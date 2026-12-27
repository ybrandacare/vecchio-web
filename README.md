# Web de Vecchio Automotores

Sitio de vecchioautomotores.com.ar. Se genera con `node build.js` a partir del stock que el dueño carga en el panel (planilla de Google) y se publica solo con GitHub Actions cada hora.

- `build.js`: arma todas las páginas (inicio, una por auto, una por tipo, sitemap y robots).
- `styles.css`, `logo.png`: diseño y logo.
- `admin/`: panel de stock. Va pegado en Apps Script de la planilla (no se publica en la web).
- `.github/workflows/publicar.yml`: publicación automática.

Configuración en GitHub: Settings > Secrets > `SHEET_ID` (ID de la planilla). Sin él, se publican autos de ejemplo.
