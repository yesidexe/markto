# Informe Técnico de Desarrollo

Este documento fue generado automáticamente para verificar el formato de exportación académica.

---

## 1. Introducción al Problema

El profesor solicita que todos los proyectos de desarrollo sean entregados en formato Microsoft Word (.docx). Para evitar errores de formateo, se utiliza una plantilla basada en Arial 11 con títulos planos en negrita.

> [!NOTE]
> Esta nota de advertencia debe ser convertida automáticamente a un párrafo formal con prefijo en negrita sin bloques rotos.

---

## 2. Métricas y Parámetros

A continuación se presenta la tabla comparativa de configuraciones:

| Parámetro | Valor Recomendado | Unidad | Propósito |
| :--- | :--- | :--- | :--- |
| Fuente Cuerpo | Arial | Tipografía | Cumplimiento formal |
| Tamaño Cuerpo | 11 | Puntos (pt) | Legibilidad estándar |
| Tamaño Títulos | 12 Negrita | Puntos (pt) | Sin estilos nativos rotos |
| Tamaño Tablas | 10 | Puntos (pt) | Compacto y limpio |

---

## 3. Diagrama de Arquitectura del Flujo

```mermaid
flowchart TD
    MD["Markdown (.md)"] --> AST["Parser AST"]
    AST --> SAN["Sanitizer (Sin '---' ni callouts)"]
    SAN --> DOCX["Word .docx (Arial 11/10/12)"]
    SAN --> PDF["PDF Vectorial"]
```

---

## 4. Implementación de Código

El siguiente bloque de código demuestra la configuración básica del motor:

```typescript
function convertirDocumento(markdown: string): Promise<Blob> {
  const ast = parseMarkdown(markdown);
  const { ast: cleanAst } = sanitizeAst(ast, { removeDividers: true });
  return buildDocx(cleanAst);
}
```

Lista de verificación completada:
1. Sin líneas divisorias continuas rotas.
2. Fuentes calibradas con precisión milimétrica.
3. Código copiable como texto real sin imágenes estáticas.

---

## 5. Modelado Matemático y Sublistas

Soporte nativo para expresiones matemáticas en línea como $E = mc^2$ o $\alpha + \beta = \theta$, y bloques matemáticos LaTeX:

$$
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

Estructura de tareas y especificaciones anidadas:
* Fase 1: Arquitectura Base
  * Parser AST con soporte GFM y LaTeX ($KaTeX$)
  * Motor nativo OpenXML para Word (.docx)
* Fase 2: Formatos de Entrega
  1. PDF Directo a 300 DPI con KaTeX
  2. Documento editable con tipografía Unicode

