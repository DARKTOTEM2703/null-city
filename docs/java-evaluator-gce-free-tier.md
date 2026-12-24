# Evaluador Java en una `e2-micro` de GCP: guía preparada, sin ejecutar

**Estado (24-dic-2026): no se creó nada.** Ningún comando de esta guía se ha ejecutado en GCP. El evaluador sigue apagado y Cloud Run no ejecuta Java de estudiantes. Los comandos marcados con **[CREA RECURSO]** requieren autorización explícita antes de correrlos.

## Conclusión

La VM puede costar USD 0 al mes para dos personas si no conserva IP pública. Pero **crearla hoy no sirve todavía**: faltan cinco cambios de código (abajo) y sin el primero la suite hostil debería negarse a correr en GCP.

| Antes de crear la VM | Por qué |
|---|---|
| 1. Aceptar Compute Engine en la comprobación de VM | `test-hostile.sh` y `HostileSandboxAcceptance.java` solo admiten `kvm` o `qemu`. `systemd-detect-virt` distingue `google` como valor propio, así que en GCP se espera un rechazo. Hay que cambiar ambos, no saltarse la comprobación. |
| 2. Límites cgroup v2 por ejecución | Hoy se usa `--nproc=1024`; no hay tope de memoria, CPU ni 32 procesos por trabajo. Diseño en [java-evaluator-disposable-vm.md](java-evaluator-disposable-vm.md). |
| 3. Una sola ejecución a la vez | `SandboxedJavaRunner` permite 2 (`SLOTS`). Con 1 GB de RAM conviene 1 y hacer esperar a la segunda persona. |
| 4. Autenticación y dirección de escucha | El servicio escucha solo en `127.0.0.1:8091` y no autentica. Para que Go lo llame debe escuchar en la IP interna y exigir un secreto. |
| 5. Cliente en `server-go` | Go no llama al evaluador. Falta la ruta con sesión, límite de tamaño y límite de frecuencia. |

Los puntos 1 a 3 bloquean la aceptación hostil. Los puntos 4 y 5 bloquean el uso desde el juego.

## Costo

| Concepto | Costo publicado | Para esta guía |
|---|---|---|
| Una `e2-micro` no interrumpible en `us-central1` | Gratis hasta las horas del mes, por cuenta de facturación | USD 0 si no hay otra `e2-micro` en la cuenta |
| Disco estándar (`pd-standard`) | 30 GB-mes gratis | USD 0 con un solo disco de 30 GB |
| Salida de red | 1 GB al mes gratis desde Norteamérica | USD 0 con texto; vigilar |
| **IP pública en uso** | **USD 0.005 por hora** | Unos USD 3.65 al mes si se deja; centavos si solo se usa para instalar |
| Cloud NAT | USD 0.0014 por hora por VM + USD 0.045 por GiB + USD 0.005 por hora de IP | No usarlo |
| Cloud Run hacia la VPC (Direct VPC egress) | Solo se paga el tráfico | USD 0 esperado. Supuesto: mismo `us-central1` y poco tráfico |

- Los USD 3.65 son 730 horas × 0.005.
- La `e2-micro` no tiene 1 vCPU completa: expone 2 vCPU que sostienen el 25 % de una en total, con ráfagas, y 1 GB de RAM.
- `pd-balanced`, que `gcloud` puede elegir por omisión, **no** entra en la capa gratuita. Por eso se fija `pd-standard`.
- El presupuesto de MXN 10 avisa, pero no detiene el gasto.

Precios leídos el 24-dic-2026; volver a comprobarlos antes de crear: [capa gratuita](https://docs.cloud.google.com/free/docs/free-cloud-features), [IP pública](https://cloud.google.com/vpc/pricing), [discos](https://cloud.google.com/compute/disks-image-pricing), [Cloud NAT](https://cloud.google.com/nat/pricing), [tipos de máquina](https://docs.cloud.google.com/compute/docs/general-purpose-machines) y [Cloud Run a VPC](https://docs.cloud.google.com/run/docs/configuring/connecting-vpc).

## 1. Crear la VM

Primero, solo lectura: confirmar que no existe otra VM que ya gaste la capa gratuita.

```sh
export CLOUDSDK_CORE_ACCOUNT=correo@example.com
P=PROYECTO_GCP; R=us-central1; Z=us-central1-a
gcloud services list --enabled --project=$P --filter='name:compute.googleapis.com'
gcloud compute instances list --project=$P
gcloud compute disks list --project=$P
```

La capa gratuita cuenta por cuenta de facturación, así que hay que revisar también los otros proyectos de esa cuenta.

**[CREA RECURSO]** Red propia, sin reglas de entrada abiertas a internet. La subred `/26` es el mínimo que pide Cloud Run.

```sh
gcloud services enable compute.googleapis.com iap.googleapis.com --project=$P
gcloud compute networks create nullcity-eval --project=$P --subnet-mode=custom
gcloud compute networks subnets create nullcity-eval-$R --project=$P --region=$R \
  --network=nullcity-eval --range=10.20.0.0/26
# SSH solo a través de IAP, nunca desde internet
gcloud compute firewall-rules create nullcity-eval-ssh-iap --project=$P --network=nullcity-eval \
  --direction=INGRESS --action=ALLOW --rules=tcp:22 \
  --source-ranges=35.235.240.0/20 --target-tags=java-evaluator
```

**[CREA RECURSO]** La VM, sin cuenta de servicio ni permisos: si algo escapara del sandbox, no encontraría credenciales de GCP. La IP pública es temporal, solo para instalar paquetes.

```sh
gcloud compute instances create nullcity-java-eval --project=$P --zone=$Z \
  --machine-type=e2-micro --provisioning-model=STANDARD \
  --image-family=ubuntu-2404-lts-amd64 --image-project=ubuntu-os-cloud \
  --boot-disk-type=pd-standard --boot-disk-size=30GB \
  --network=nullcity-eval --subnet=nullcity-eval-$R --tags=java-evaluator \
  --no-service-account --no-scopes \
  --metadata=block-project-ssh-keys=TRUE \
  --shielded-secure-boot --shielded-vtpm --shielded-integrity-monitoring

gcloud compute ssh nullcity-java-eval --project=$P --zone=$Z --tunnel-through-iap
```

## 2. Dentro de la VM: swap y paquetes

```sh
# Swap de 2 GB
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-nullcity-swap.conf
sudo sysctl --system
free -h && swapon --show

# JDK 21 y herramientas del sandbox
sudo apt update
sudo apt install --no-install-recommends openjdk-21-jdk-headless bubblewrap apparmor apparmor-profiles util-linux

# Usuario sin login ni sudo
sudo useradd --system --create-home --home-dir /var/lib/nullcity-eval --shell /usr/sbin/nologin nullcity-eval
sudo install -d -o nullcity-eval -g nullcity-eval -m 0750 /opt/nullcity-evaluator
```

El swap evita que el sistema mate procesos por falta de memoria, pero es disco lento: **no sustituye los límites por ejecución**. Los trabajos de estudiantes deben quedar con `memory.swap.max=0`; el swap es para el sistema y el servicio.

Ubuntu 24.04 restringe los espacios de nombres sin privilegios. Hay que cargar el perfil oficial de AppArmor para Bubblewrap y conservar la restricción activa:

```sh
ls /usr/share/apparmor/extra-profiles/bwrap-userns-restrict
sudo install -m 0644 /usr/share/apparmor/extra-profiles/bwrap-userns-restrict /etc/apparmor.d/
sudo apparmor_parser -r /etc/apparmor.d/bwrap-userns-restrict
sysctl kernel.apparmor_restrict_unprivileged_userns   # debe seguir en 1
```

Si el perfil no existe o el sandbox falla, detenerse. No desactivar AppArmor ni correr el evaluador como root.

## 3. Aceptación hostil, antes de exponer nada

Requiere los cambios 1 a 3 de la tabla inicial. Desde la computadora local, enviar solo el código fuente:

```sh
git archive --format=tar.gz -o /tmp/nullcity-evaluator.tar.gz HEAD evaluator-java
sha256sum /tmp/nullcity-evaluator.tar.gz
gcloud compute scp /tmp/nullcity-evaluator.tar.gz nullcity-java-eval:/tmp/ --project=$P --zone=$Z --tunnel-through-iap
```

Quitar la IP pública. Sin ella ni Cloud NAT, la VM no sale a internet y deja de generar ese costo:

```sh
NAT=$(gcloud compute instances describe nullcity-java-eval --project=$P --zone=$Z \
  --format='value(networkInterfaces[0].accessConfigs[0].name)')
gcloud compute instances delete-access-config nullcity-java-eval --project=$P --zone=$Z --access-config-name="$NAT"
```

Entrar otra vez por IAP y ejecutar:

```sh
sha256sum /tmp/nullcity-evaluator.tar.gz     # comparar con el valor local
sudo tar -xzf /tmp/nullcity-evaluator.tar.gz -C /opt/nullcity-evaluator --strip-components=1
sudo chown -R nullcity-eval:nullcity-eval /opt/nullcity-evaluator
curl -m 5 https://example.com && echo 'MAL: hay salida a internet' || echo 'ok: sin internet'
systemd-detect-virt --vm

# Primero la suite confiable
sudo -u nullcity-eval bash /opt/nullcity-evaluator/test.sh

# Marcador: solo aquí, nunca en una computadora de trabajo. Se borra al reiniciar.
echo NULLCITY_DISPOSABLE_VM | sudo tee /run/nullcity-evaluator-disposable >/dev/null
sudo chmod 0444 /run/nullcity-evaluator-disposable
sudo -u nullcity-eval env NULLCITY_ALLOW_HOSTILE_TESTS=YES bash /opt/nullcity-evaluator/test-hostile.sh
```

**Se acepta solo si** termina con código 0 e imprime `Hostile SandboxAcceptance passed inside the marked disposable VM.`, y además se comprobó que los límites cgroup se aplican y se limpian. Cualquier otro resultado significa no conectar el evaluador.

Riesgo por medir: el evaluador da 10 s al arranque de prueba, 10 s a la compilación y 3 s a cada caso. Con un 25 % de CPU sostenida pueden agotarse sin que haya un ataque. Repetir la suite varias veces; si falla por tiempo, probar una `e2-small`, que **sí se cobra**, antes que relajar límites.

Después de la suite hostil, borrar esa VM y crear una limpia para dar servicio.

## 4. Restringir quién la llama

No crear ninguna regla con origen `0.0.0.0/0` ni reponer la IP pública. Cuando los puntos 4 y 5 estén listos y aprobados:

**[CREA RECURSO / CAMBIA CLOUD RUN]**

```sh
# Cloud Run entra a la red privada con una etiqueta propia
gcloud run services update null-city --project=$P --region=$R \
  --network=nullcity-eval --subnet=nullcity-eval-$R \
  --network-tags=nullcity-backend --vpc-egress=private-ranges-only

# Solo esa etiqueta alcanza el puerto del evaluador
gcloud compute firewall-rules create nullcity-eval-from-backend --project=$P --network=nullcity-eval \
  --direction=INGRESS --action=ALLOW --rules=tcp:8091 \
  --source-tags=nullcity-backend --target-tags=java-evaluator
```

Con `private-ranges-only`, la conexión a Neon sigue saliendo como hoy. El firewall no basta por sí solo: Go debe enviar un secreto guardado en Secret Manager y el evaluador debe rechazar cualquier llamada sin él.

Comprobar al final:

```sh
gcloud compute firewall-rules list --project=$P --filter='network:nullcity-eval' \
  --format='table(name,sourceRanges.list(),sourceTags.list(),allowed[].map().firewall_rule().list())'
gcloud compute instances describe nullcity-java-eval --project=$P --zone=$Z \
  --format='value(networkInterfaces[0].accessConfigs)'   # vacío = sin IP pública
```

## 5. Apagarla o borrarla

```sh
# Apagar: deja de correr; el disco sigue contando en los 30 GB
gcloud compute instances stop nullcity-java-eval --project=$P --zone=$Z

# Borrar todo. Destructivo: confirmar antes que el nombre es el correcto
gcloud compute instances delete nullcity-java-eval --project=$P --zone=$Z --delete-disks=all
gcloud compute firewall-rules delete nullcity-eval-ssh-iap nullcity-eval-from-backend --project=$P
gcloud compute networks subnets delete nullcity-eval-$R --project=$P --region=$R
gcloud compute networks delete nullcity-eval --project=$P

# Comprobar que no quedó nada cobrable
gcloud compute instances list --project=$P; gcloud compute disks list --project=$P; gcloud compute addresses list --project=$P
```

Si Cloud Run ya usa la red, desconectarlo antes con `gcloud run services update null-city --project=$P --region=$R --clear-network`. La subred puede tardar en liberarse.
