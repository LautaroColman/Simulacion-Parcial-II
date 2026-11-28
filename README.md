# Simulacion-Parcial-II

Proyecto web interactivo desarrollado con Phaser y Vite.

## Requisitos

- Node.js compatible con Vite 8 (Node 20.19+ o 22.12+).
- npm.

## Instalar dependencias

```powershell
npm ci
```

## Ejecutar en local

```powershell
npm run dev
```

## Generar la versión de producción

```powershell
npm run build
```

La carpeta generada es `dist/`. Para probar esa versión localmente:

```powershell
npm run preview
```

## GitHub Pages

El flujo `.github/workflows/deploy.yml` instala las dependencias, compila el proyecto
y publica exclusivamente `dist/`. Para la compilación en GitHub Actions se establece
`GITHUB_PAGES=true`, que configura la ruta `/Simulacion-Parcial-II/`. En desarrollo
local Vite utiliza `/` como ruta base.

En GitHub, abrir **Settings → Pages** y seleccionar **GitHub Actions** en
**Build and deployment → Source**. No seleccionar la raíz del repositorio como fuente:
el navegador debe recibir el HTML compilado de `dist/`, no el `index.html` fuente que
importa `/src/main.js`.

El workflow se ejecuta al subir cambios a `main`, `master` o `develop`, y también puede
iniciarse manualmente desde la pestaña **Actions**.

## Limpiar dependencias locales

Para eliminar la instalación de dependencias y el compilado anterior desde PowerShell,
ejecutar en la carpeta del proyecto:

```powershell
Remove-Item -Recurse -Force .\node_modules, .\dist -ErrorAction SilentlyContinue
npm ci
```

No borrar `.git`: esa carpeta mantiene el historial y la conexión del repositorio local.
