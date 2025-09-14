# 📚 Cuestionario de Materias (Frontend Puro)

Aplicación web para practicar preguntas de opción múltiple directamente desde archivos de texto, **sin servidor** ni base de datos.

## 🚀 Características

- **100 % Frontend**: solo HTML, CSS y JS.  
- Carga preguntas desde archivos `.txt` con formato simple (`p:`, `oi:`, `oc:`).  
- Soporta preguntas con **una o varias respuestas correctas**.  
- Baraja preguntas y opciones de forma aleatoria.  
- Muestra una pregunta por vez, con contador de aciertos, errores y puntaje parcial.  
- **Historial local**: guarda los exámenes realizados en el navegador (LocalStorage).

---

## 🗂️ Estructura de Archivos

```
index.html
styles.css
script.js
materias.json          <-- lista de materias/archivos
materias/
  Materia 1/
    PreguntasUnidad1.txt
    PreguntasUnidad2.txt
  Materia 2/
    PreguntasUnidad1.txt
```

> **materias.json** describe qué carpetas y archivos se mostrarán en los combos.

Ejemplo de `materias.json`:

```json
[
  { "name": "Materia 1", "files": ["PreguntasUnidad1.txt", "PreguntasUnidad2.txt"] },
  { "name": "Materia 2", "files": ["PreguntasUnidad1.txt"] }
]
```

---

## 📝 Formato de Preguntas

Cada archivo `.txt` debe seguir este esquema:

```
p : ¿Pregunta?
oi : respuesta incorrecta
oi : otra incorrecta
oc : respuesta correcta
p : Siguiente pregunta...
oi : opción incorrecta
oc : opción correcta
```

- `p`  → enunciado de la pregunta  
- `oi` → opción incorrecta  
- `oc` → opción correcta (puede haber varias)

> Las opciones pueden escribirse con o sin espacio después de `:`  
> (por ejemplo `p:` o `p :`).

---

## ▶️ Cómo Usar

1. **Descarga o clona** este proyecto y coloca tu carpeta `materias/` y el archivo `materias.json` en la raíz junto a `index.html`.
2. Abre `index.html` en un navegador moderno (Chrome, Firefox, Edge, etc.).  
   > Puedes hacer doble clic o usar una extensión como *Live Server* si deseas autorecarga.
3. En la página:
   - Selecciona la **materia** y luego el **archivo de preguntas**.
   - Pulsa **Cargar preguntas** y luego **Empezar** para iniciar el cuestionario.

---

## 💡 Tips

- Para agregar nuevas materias o archivos:
  1. Crea una carpeta dentro de `materias/` con el nombre de la materia.
  2. Añade dentro los nuevos `.txt` con preguntas.
  3. Edita `materias.json` agregando esa materia y el nombre de los archivos.

- El **historial** se guarda en el navegador y se limpia automáticamente si borras los datos de sitio.

---

## 🛠️ Personalización

- **Estilos**: Modifica `styles.css` o agrega clases de Tailwind en `index.html`.
- **Puntaje**: Por defecto cada pregunta vale 1 punto.  
  Preguntas con varias correctas reparten 1 punto entre todas.

---

## 📄 Requisitos

- Navegador moderno (Chrome 90+, Firefox 90+, Edge 90+, Safari 14+).  
- No se necesita Node, PHP ni ningún servidor.

---

## 👩‍💻 Créditos

Desarrollado para practicar y autoevaluarse en materias universitarias,  
utilizando **HTML + Tailwind + JavaScript puro**.
