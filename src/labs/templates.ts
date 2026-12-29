export type LabProject = {
  id: string;
  title: string;
  summary: string;
  ticket: string;
  review: string;
  files: Record<string, string>;
};
export const projects: LabProject[] = [
  {
    id: 'inventory',
    title: 'Inventario empresarial',
    summary: 'API de existencias y consola Angular con PostgreSQL.',
    ticket:
      'INV-104 · Evitar que una reserva deje el inventario en negativo. Requisito: operación transaccional y respuesta 409.',
    review: 'Revisa la concurrencia en StockService y solicita una prueba para dos reservas simultáneas.',
    files: {
      'README.md':
        '# Inventario empresarial\n\nLaboratorio guiado. Requiere Java 21, Maven, Node.js y PostgreSQL.\n\n## Ticket INV-104\nReservar unidades de forma atómica.\n',
      'backend/pom.xml':
        '<project><modelVersion>4.0.0</modelVersion><groupId>city.nullcity</groupId><artifactId>inventory-api</artifactId><version>1.0.0</version><properties><maven.compiler.release>21</maven.compiler.release></properties></project>',
      'backend/src/main/java/city/inventory/StockService.java':
        'package city.inventory;\n\npublic class StockService {\n  public int reserve(int available, int requested) {\n    // TODO INV-104: validar y reservar atómicamente; usa una transacción en el proyecto completo.\n    return available;\n  }\n}\n',
      'backend/src/test/java/city/inventory/StockServiceTest.java':
        'package city.inventory;\n\nimport static org.junit.jupiter.api.Assertions.*;\nimport org.junit.jupiter.api.Test;\nclass StockServiceTest {\n @Test void rejectsNegativeRequest(){ assertThrows(IllegalArgumentException.class, () -> new StockService().reserve(10,-1)); }\n}\n',
      'frontend/src/app/inventory/inventory.component.ts':
        "import { Component } from '@angular/core';\n@Component({selector:'app-inventory',template:`<h1>Inventario</h1><p>Conecta este panel con GET /api/stock.</p>`})\nexport class InventoryComponent {}\n",
      'database/V1__stock.sql':
        'CREATE TABLE stock (sku text PRIMARY KEY, available integer NOT NULL CHECK (available >= 0));\n',
    },
  },
  {
    id: 'commerce',
    title: 'Comercio electrónico',
    summary: 'Catálogo, carrito y ciclo de compra con API REST.',
    ticket: 'SHOP-208 · El carrito debe rechazar cantidades inválidas y preservar el total en centavos.',
    review: 'Revisa validación de precio del lado servidor y cobertura de integración.',
    files: {
      'README.md': '# Commerce API\nTicket SHOP-208: carrito consistente y validado.\n',
      'backend/src/main/java/city/commerce/CartService.java':
        'package city.commerce;\npublic class CartService {\n  public long totalCents(int quantity, long unitPriceCents) {\n    // TODO: valida entradas y evita overflow.\n    return quantity * unitPriceCents;\n  }\n}\n',
      'backend/src/test/java/city/commerce/CartServiceTest.java':
        '// TODO: pruebas de cero, negativos, límite y total válido.\n',
      'frontend/src/app/cart/cart.component.ts': '// TODO: UI Angular accesible para revisar carrito y errores HTTP.\n',
      'database/V1__commerce.sql':
        'CREATE TABLE product(id bigserial PRIMARY KEY, sku text UNIQUE NOT NULL, price_cents bigint NOT NULL CHECK(price_cents >= 0));\nCREATE TABLE cart_item(id bigserial PRIMARY KEY, product_id bigint REFERENCES product(id), quantity integer NOT NULL CHECK(quantity > 0));\n',
    },
  },
  {
    id: 'finance',
    title: 'Operaciones financieras simuladas',
    summary: 'Libro de movimientos inmutable y conciliación; sin dinero real.',
    ticket: 'FIN-031 · Impedir transferencias con saldo insuficiente y registrar auditoría.',
    review: 'Busca riesgos de doble gasto, idempotencia y autorización por cuenta.',
    files: {
      'README.md': '# Ledger simulado\nNo conecta con bancos ni dinero real. Ticket FIN-031.\n',
      'backend/src/main/java/city/ledger/TransferService.java':
        'package city.ledger;\npublic class TransferService {\n  // TODO: implementa transferencia con transacción, idempotencia y registro de auditoría.\n}\n',
      'backend/src/test/java/city/ledger/TransferServiceTest.java':
        '// TODO: saldo insuficiente, repetición idempotente y transferencia válida.\n',
      'database/V1__ledger.sql':
        'CREATE TABLE ledger_entry(id uuid PRIMARY KEY, account_id uuid NOT NULL, amount_cents bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());\n',
      'docs/threat-model.md':
        '# Modelo de amenazas\nDocumenta autorización por cuenta, replay, concurrencia y trazabilidad.\n',
    },
  },
  {
    id: 'enterprise',
    title: 'Administración empresarial',
    summary: 'Gestión de personas, roles y solicitudes auditables.',
    ticket: 'ERP-077 · Los usuarios solo pueden editar su perfil; RRHH puede gestionar altas.',
    review: 'Verifica autorización en servidor, separación Controller/Service y eventos de auditoría.',
    files: {
      'README.md': '# Portal empresarial\nTicket ERP-077 · RBAC y auditoría.\n',
      'backend/src/main/java/city/erp/EmployeeController.java':
        'package city.erp;\n// TODO: define endpoints REST con DTOs y autorización explícita.\n',
      'backend/src/main/java/city/erp/EmployeeService.java':
        'package city.erp;\n// TODO: reglas de negocio y auditoría; no confíes en roles enviados por el cliente.\n',
      'backend/src/test/java/city/erp/EmployeeAuthorizationTest.java':
        '// TODO: pruebas de acceso permitido y denegado para empleado y RRHH.\n',
      'frontend/src/app/employees/employee-list.component.ts':
        '// TODO: listado Angular con estados de carga, error y accesibilidad.\n',
      'database/V1__employees.sql':
        'CREATE TABLE employee(id uuid PRIMARY KEY, email text UNIQUE NOT NULL, display_name text NOT NULL);\n',
    },
  },
];
