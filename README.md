# Control de Rondas PWA — Empresa Demo (BridgeConnect SPA)

Web App responsiva (*mobile-first* / PWA) lista para subir a **GitHub + Vercel** y probar en terreno desde cualquier celular (Android o iPhone).

## Estructura del proyecto

```text
rondas-guardias-demo/
├── index.html          # Estructura principal y vistas (Turno, Rondas, Novedad, Reporte)
├── manifest.json       # Configuración PWA para instalar en pantalla de inicio
├── css/
│   └── styles.css      # Estilos responsivos mobile-first y formato de impresión PDF A4
├── js/
│   └── app.js          # GPS, cámara con marca de agua, localStorage y alertas WhatsApp
├── assets/
│   └── icon.svg        # Ícono vectorial de la aplicación
└── README.md           # Guía rápida de despliegue
```

## Despliegue rápido en GitHub + Vercel

1. Descomprime esta carpeta y sube todo su contenido a un repositorio nuevo en GitHub (ej. `rondas-demo`).
2. Entra a [vercel.com](https://vercel.com), haz clic en **Add New → Project**, importa el repositorio y presiona **Deploy**.
3. Abre el link HTTPS generado desde tu teléfono.
4. Toca el **engranaje** arriba a la derecha para ingresar tu número de WhatsApp (`569XXXXXXXX`), nombre de la empresa y nombre de la instalación.
5. En el menú del navegador del teléfono elige **"Agregar a la pantalla principal"** para usarla en pantalla completa como una app nativa.
