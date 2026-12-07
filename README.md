# Argumeter

Arma tu horario de Derecho 2027 (Universidad del Atlántico): compara los grupos de cada materia, evita cruces y exporta tu guía de matrícula en PDF.

## Uso

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # pruebas de lógica (cruces, franjas, orden, generador, parser)
npm run build        # build de producción en dist/
```

Rutas: `/` (landing), `/empezar` (formulario de 4 pasos), `/horario` (armado del horario).

## Datos

- `src/data/pensum-derecho.json`: pénsum Derecho 2020 (10 semestres, 73 asignaturas, 164 créditos), transcrito del plan de estudios oficial.
- `src/data/subjects-2027-1.json`: grupos y horarios, generados por el importador. **Hoy contiene los datos del reporte 2026-1** mientras se publica la oferta 2027-1; la app muestra un aviso discreto mientras la fuente no sea del período.
- `src/data/repository.ts`: única puerta de acceso a los datos (une pénsum y horarios por código). Para pasar a una API basta con reimplementarla.
- `src/data/seed.ts`: los 7 cursos de primer semestre usados como semilla en las pruebas.

### Importar un reporte nuevo

Pon el PDF de Academusoft en `data/raw/` y ejecuta:

```bash
npm run parse-report -- data/raw/reporte-2027-1.pdf --period 2027-1
```

El script (`scripts/parse-report.ts`) lee el PDF con `pdfjs-dist` (coordenadas reales de cada texto, sin depender de `pdftotext`), deduce el día por la columna más cercana del encabezado Lunes…Sábado, normaliza `06:31 → 06:30`, une clases consecutivas, interpreta `NDOC` (docente `null`) y `NREF` (sin salón), toma los nombres con tildes del pénsum y escribe un resumen por consola (materias por semestre y grupos por materia) para revisar a ojo.

`npx tsx scripts/sample-guide.ts salida.pdf` genera una guía PDF de ejemplo sin abrir la app.

## Estructura

```
src/
  app/            rutas
  components/     Logo, Icon, Button, Segmented, Tag, Chip, Modal, BottomSheet
  data/           JSON, tipos y repository.ts
  features/
    landing/      página de inicio y demos animadas
    onboarding/   formulario /empezar
    schedule/     /horario: WeekGrid, DayAgenda, SubjectList, GroupPanel, conflicts.ts
    export/       pdf.ts (jsPDF), GuidePreview
  lib/            horas y franjas, carriles, media queries
  store/          estado global (Zustand) persistido en localStorage
  styles/         tokens.css, base.css
scripts/          importador del reporte y sus pruebas
```
