# Propuesta: VM desechable para aceptación hostil del evaluador Java

**Estado: propuesta, pendiente de autorización.** No se creó ni arrancó una VM y no se ejecutó `SandboxAcceptance` hostil. No se tocó AppArmor ni sysctl. Los comandos con `sudo` están señalados como administrativos y son pasos futuros, no comandos ejecutados.

## Resultado de Playwright actual

La última corrida de `pnpm test:e2e` terminó con **3/3 pruebas pasadas** y `test-results/.last-run.json` registra `status: passed`, `failedTests: []`. La prueba principal utiliza dos contextos Chromium separados para el flujo de sala/Boot Sequence; la suite también comprueba rechazo de tercero y PGlite. Capturas de la interfaz están en `artifacts/multiplayer/player-a-boot-street.png`, `player-b-boot-street.png`, `player-a-same-room.png` y `player-b-same-room.png`.

## Recursos y decisión para este anfitrión

Propuesta para Ubuntu Server 24.04 LTS sin entorno gráfico, 2 vCPU, 2 GiB RAM y disco QCOW2 de 20 GiB. El disco es desechable; durante la provisión solo tendría una red NAT temporal para instalar paquetes. Antes de ejecutar pruebas, se elimina la NIC virtual y se confirma que Bubblewrap crea el namespace de red sin interfaces externas.

La comprobación local del 20-dic-2026 mostró 8 CPU lógicas, `/dev/kvm`, `qemu-system-x86_64`, `virsh`, 184 GiB libres en `/`, pero solo **2.3 GiB de RAM disponible** y carga 1.80/3.43/2.82. No hay headroom suficiente para un guest de 2 GiB más QEMU y el host. **No iniciar la VM ahora.** Volver a comprobar cuando haya al menos 3.5 GiB disponibles y carga razonable. El disco y KVM no son el bloqueo; hoy el margen de memoria sí lo es.

Comprobación antes de crear:

```sh
nproc
free -h
awk '/MemAvailable/ {printf "MemAvailable: %.2f GiB\\n", $2/1048576}' /proc/meminfo
uptime
df -h /var/lib/libvirt/images
test -r /dev/kvm && test -w /dev/kvm && echo 'KVM usable by current account' || echo 'KVM permission/admin setup required'
virsh list --all
```

Umbral propuesto: 2 CPU lógicas libres para el guest, ≥3.5 GiB `MemAvailable`, ≥25 GiB libres en el volumen de imágenes y KVM accesible por libvirt. No cambiar el límite global de memoria/CPU ni detener cargas del host para forzar el umbral.

## Provisión administrativa, solo después de autorización

1. Obtener una ISO **Ubuntu Server 24.04 LTS** oficial y verificar su SHA-256 contra el manifiesto oficial de la misma publicación. El archivo debe estar disponible localmente como `/var/lib/libvirt/images/ubuntu-server-24.04.iso`; esa ruta es solo una convención de la propuesta.
2. Crear la máquina en libvirt como usuario QEMU no root, sin USB passthrough, sin clipboard, sin guest agent, sin carpetas/portapapeles compartidos y con consola serial. La red NAT temporal es solo para aprovisionar paquetes.

**[ADMINISTRATIVO — no ejecutar sin autorización]**

```sh
sudo virt-install \
  --name nullcity-evaluator-disposable \
  --memory 2048 --vcpus 2 \
  --disk path=/var/lib/libvirt/images/nullcity-evaluator-disposable.qcow2,size=20,format=qcow2,bus=virtio \
  --cdrom /var/lib/libvirt/images/ubuntu-server-24.04.iso \
  --network network=default,model=virtio \
  --graphics none --console pty,target_type=serial --boot useserial=on
```

3. Instalar Ubuntu mínimo. En consola del guest, actualizar el sistema e instalar JDK, herramientas de sandbox y herramientas de verificación:

```sh
sudo apt update
sudo apt install --no-install-recommends openjdk-21-jdk-headless bubblewrap apparmor util-linux coreutils ca-certificates
java -version
javac -version
bwrap --version
systemd-detect-virt --vm
```

4. Dentro del guest, conservar AppArmor activo y el valor global de user namespaces del perfil de la distro. Usar únicamente el perfil `bwrap-userns-restrict` de Ubuntu ya autorizado y revisado en la fase previa. Verificar que la política cargó y que el preflight manual `/usr/bin/true` funciona como el usuario de servicio. **No desactivar AppArmor ni cambiar sysctl globales.** Si el perfil oficial no está instalado/cargado o Bubblewrap falla, abortar: no sustituirlo por `--privileged`, capabilities, root o aislamiento relajado.
5. Crear identidad de servicio sin login, sin sudo y sin pertenecer a grupos privilegiados:

```sh
sudo useradd --system --create-home --home-dir /var/lib/nullcity-eval --shell /usr/sbin/nologin nullcity-eval
sudo install -d -o root -g nullcity-eval -m 0750 /opt/nullcity-evaluator
```

El proceso que lanza `javac`/`java` debe correr como `nullcity-eval`, nunca root. No poner tokens, `DATABASE_URL`, claves SSH privadas, variables del host ni ficheros de estudiantes reales dentro del guest.

6. El runner necesita límites duros **por ejecución** antes de aceptar estudiantes. Propuesta para cada invocación aislada:

| Recurso | Límite propuesto | Mecanismo necesario |
| --- | ---: | --- |
| Memoria residente | 512 MiB por compilación o caso de prueba | cgroup v2 `memory.max=536870912`, swap `memory.swap.max=0` |
| CPU acumulada | 10 s `javac`, 2 s por caso de ejecución | RLIMIT_CPU + supervisor que mata el cgroup al vencer wall clock |
| CPU paralela | 1 CPU por ejecución | cgroup v2 `cpu.max=100000 100000` |
| Procesos/hilos | 32 por ejecución | cgroup v2 `pids.max=32` |
| Wall clock | 10 s compilación; 3 s por caso | timeout del runner; terminar todo el cgroup, no solo el proceso padre |
| Memoria de trabajo | 32 MiB `/work`, 8 MiB `/tmp` | tmpfs privado actual de Bubblewrap |
| Archivo compilado | 8 MiB JAR | límite del runner + `RLIMIT_FSIZE` |
| Código fuente | 16 KiB | validación previa existente |
| Salida | 16 KiB por caso | drenaje limitado existente |
| Descriptores | 64 | RLIMIT_NOFILE actual |

El runner actual ya tiene límites de tiempo, `RLIMIT_AS`, archivos, descriptores, tamaño de fuente/JAR/salida y tmpfs. Pero actualmente usa `--nproc=1024`, que **no demuestra** el límite de 32 procesos por trabajo, y no establece cgroups de memoria/CPU/pids por ejecución. Antes de correr aceptación hostil, implementar cgroup v2 separado por cada ejecución. No usar solo `systemd-run` por llamada sin probar que todos los descendientes permanecen en el scope y que al timeout se mata el cgroup entero. El evaluador debe fallar cerrado si no obtiene límites cgroup verificables.

Diseño recomendado en guest: arrancar el proceso de aceptación mediante una unidad transient de systemd bajo usuario no root, con `Delegate=cpu memory pids`; el servicio delegado crea un sub-cgroup único por ejecución, configura `memory.max`, `memory.swap.max`, `cpu.max` y `pids.max` antes de `exec`, y lo elimina al terminar. Verificar desde fuera del cgroup valores de `memory.events`, `pids.events`, `cpu.stat`, pertenencia de descendientes y limpieza. Los dos trabajos concurrentes deben tener IDs/cgroups distintos. Si esta implementación no existe o no se puede verificar, no continuar con SandboxAcceptance ni abrir evaluación.

## Bundle del evaluador sin carpetas compartidas

Preparar en el host un bundle reproducible con solo `evaluator-java/` y el código fuente versionado, sin `.env*`, credenciales, `node_modules`, cachés ni datos personales. Calcular hash. Convertir el archivo en ISO de solo lectura, adjuntarlo como CD-ROM virtual; dentro del guest verificar el hash, copiarlo al disco local, desmontar y retirar el CD-ROM antes de ejecutar pruebas. No usar virtiofs, 9p, carpetas compartidas ni SSH/SCP de ida y vuelta.

Ejemplo de empaquetado host (requiere `xorriso` ya disponible; no instala nada):

```sh
tar --sort=name --mtime='UTC 2026-12-20' --owner=0 --group=0 --numeric-owner \
  --exclude='*.env' --exclude='.env*' --exclude='node_modules' --exclude='build' \
  -czf /tmp/nullcity-evaluator-source.tar.gz evaluator-java
sha256sum /tmp/nullcity-evaluator-source.tar.gz
xorriso -as mkisofs -o /tmp/nullcity-evaluator-source.iso /tmp/nullcity-evaluator-source.tar.gz
sha256sum /tmp/nullcity-evaluator-source.iso
```

**[ADMINISTRATIVO — después de apagar el guest; no ejecutar sin autorización]** Copiar el ISO a la carpeta libvirt, adjuntarlo como CD-ROM read-only, iniciar el guest, verificar hashes antes de extraer y desmontar; después retirar el dispositivo virtual:

```sh
sudo install -o root -g libvirt-qemu -m 0640 /tmp/nullcity-evaluator-source.iso /var/lib/libvirt/images/nullcity-evaluator-source.iso
sudo virsh attach-disk nullcity-evaluator-disposable /var/lib/libvirt/images/nullcity-evaluator-source.iso sdb --type cdrom --mode readonly --config
```

El grupo de proceso QEMU puede variar por configuración de libvirt; verificar propiedad/ACL reales en lugar de aplicar permisos amplios. Dentro del guest, montar el CD-ROM `ro`, verificar `sha256sum`, extraer el código como `nullcity-eval` y desmontar. No dejar el ISO montado durante los tests.

## Cortar red y preparar la aceptación

Después de instalar paquetes y transferir los fuentes: apagar la VM. Retirar su interfaz persistente de libvirt. Volver a iniciar, verificar `virsh domiflist` vacío desde el host y que el guest no tenga ruta/dispositivo de red. `bubblewrap --unshare-all` crea además namespaces nuevos (incluido network); la prueba debe confirmar que un programa no llega al loopback del host. No conectar el guest a la LAN. No exponer SSH ni puertos de servicio.

**[ADMINISTRATIVO — después de autorizar]**

```sh
sudo virsh shutdown nullcity-evaluator-disposable
sudo virsh detach-interface nullcity-evaluator-disposable --type network --config
sudo virsh start nullcity-evaluator-disposable
sudo virsh domiflist nullcity-evaluator-disposable
```

La salida de `domiflist` debe contener cero interfaces. Si no, apagar y corregir antes de testear. En la consola del guest, crear el marcador solo con administración de la VM desechable:

```sh
printf 'NULLCITY_DISPOSABLE_VM\n' | sudo tee /run/nullcity-evaluator-disposable >/dev/null
sudo chown root:root /run/nullcity-evaluator-disposable
sudo chmod 0444 /run/nullcity-evaluator-disposable
stat -c '%U:%a' /run/nullcity-evaluator-disposable
```

El marcador es deliberadamente efímero, root-owned y creado **solo dentro de la VM aprobada**. No crearlo en el anfitrión.

## Ejecución autorizada y criterios

Primero verificar cuenta y aislamiento sin código arbitrario: `id nullcity-eval`, `systemd-detect-virt --vm` devuelve `kvm`/`qemu`, no hay NIC, no hay mounts compartidos, `bwrap`/JDK 21 pasan el preflight con UID de servicio, AppArmor sigue activo y el marcador cumple owner/mode. En la consola del guest:

```sh
cd /opt/nullcity-evaluator
sudo -u nullcity-eval env NULLCITY_ALLOW_HOSTILE_TESTS=YES \
  java --add-modules jdk.httpserver -ea -cp build/classes \
  city.evaluator.HostileSandboxAcceptance
```

La prueba actual también espera el bundle compilado (`./build.sh`). Antes de ejecutar, desde el directorio del repo ya transferido:

```sh
sudo -u nullcity-eval ./build.sh
sudo -u nullcity-eval env NULLCITY_ALLOW_HOSTILE_TESTS=YES pnpm test:java-evaluator:hostile
```

El segundo comando requiere `pnpm` solo si el paquete se usa dentro del guest. Para limitar paquetes y superficie es preferible el primer entry point Java después de compilar con JDK 21; si se usa el script `test-hostile.sh`, comprobar que el cwd sea el bundle y que no accede a Internet. La suite debe pasar compilación, sintaxis, límites de CPU/tiempo/memoria/salida/pids, dos estudiantes concurrentes, archivos/secretos invisibles y loopback/red inaccesibles. Cualquier fallo o resultado inconcluso aborta; no conectar Go ni cambiar `enabled:false`.

La aceptación no prueba por sí sola protección de una cuenta multiusuario de producción. Tras pasar, todavía falta revisión independiente del cgroup wrapper, del servicio no root, la limpieza de cada job y la integración autenticada con Go antes de cualquier habilitación posterior.

## Recopilación y eliminación

Guardar únicamente logs sanitizados de test y versiones/hashes; no exportar fuentes de estudiante ni credenciales. Apagar el guest, retirar ISO, destruir overlay y definición libvirt. Como todos los datos del test son sintéticos, no hace falta preservar el disco.

**[ADMINISTRATIVO — limpieza, solo tras aprobación]**

```sh
sudo virsh shutdown nullcity-evaluator-disposable
# Esperar y comprobar que pasó a shut off; si está bloqueada, usar destroy solo en esta VM desechable.
sudo virsh domstate nullcity-evaluator-disposable
sudo virsh undefine nullcity-evaluator-disposable --nvram
sudo rm -f /var/lib/libvirt/images/nullcity-evaluator-disposable.qcow2
sudo rm -f /var/lib/libvirt/images/nullcity-evaluator-source.iso
```

El instalador ISO base se conserva si pertenece al operador y se verificó; no es disco de datos de la VM. Antes de borrar, confirmar que el nombre/disk path corresponde solo a `nullcity-evaluator-disposable`.

## Decisión pendiente

Esta VM es local y gratuita, pero requiere intervención administrativa para aprovisionar KVM/libvirt, la NIC temporal, paquetes del guest y marcador; no usar servicios cloud. Ahora mismo no debe crearse: la disponibilidad de RAM del host es menor que el umbral. El siguiente cambio de código necesario es cgroup v2 por ejecución y pruebas de que el límite de procesos sea realmente 32, no el RLIMIT global 1024 actual.
