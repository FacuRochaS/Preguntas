// ---------- CONFIGURACIÓN ----------
// Opción 1: usar un archivo materias.json (recomendado)
async function cargarMaterias() {
    const res = await fetch('materias.json'); // debe estar en la raíz
    if (!res.ok) throw new Error('No se pudo leer materias.json');
    return await res.json();
}

// Si preferís NO usar fetch, descomentá esto y borra la función cargarMaterias():
// const MATERIAS_FIJAS = [
//   { name: "Materia 1", files: ["PreguntasUnidad1.txt", "PreguntasUnidad2.txt"] },
//   { name: "Materia 2", files: ["PreguntasUnidad1.txt"] }
// ];

// ---------- UTILIDADES ----------
const $ = id => document.getElementById(id);

function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}

function parsePreguntas(text) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l);
    const preguntas = [];
    let current = null;

    lines.forEach(line => {
        const [keyRaw, ...rest] = line.split(':');
        if (!rest.length) return;
        const key = keyRaw.trim().toLowerCase();
        const value = rest.join(':').trim();

        if (key === 'p') {
            if (current) preguntas.push(current);
            current = { texto: value, correctas: [], incorrectas: [] };
        } else if (key === 'oc' || key === 'oi') {
            if (!current) return;
            if (key === 'oc') current.correctas.push(value);
            else current.incorrectas.push(value);
        }
    });
    if (current) preguntas.push(current);
    return preguntas;
}

// ---------- ESTADO ----------
let materias = [];
let preguntas = [];
let ordenPreguntas = [];
let indice = 0;
let puntaje = 0;
let puntajeMax = 0;
let historial = JSON.parse(localStorage.getItem('historial_cuestionarios') || '[]');

// ---------- DOM ----------
const selectMateria = $('select-materia');
const selectArchivo = $('select-archivo');
const btnCargar = $('btn-cargar');
const btnEmpezar = $('btn-empezar');
const infoTotal = $('info-total');
const infoBien = $('info-bien');
const infoMal = $('info-mal');
const pantallaInicial = $('pantalla-inicial');
const quizArea = $('quiz-area');
const textoPregunta = $('texto-pregunta');
const formOpciones = $('form-opciones');
const indiceSpan = $('indice');
const totalSpan = $('total');
const puntajeAcumulado = $('puntaje-acumulado');
const btnSiguiente = $('btn-siguiente');
const btnAnterior = $('btn-anterior');
const resultadoDiv = $('resultado');
const pantallaResultado = $('puntaje-final');
const puntajeMaximoSpan = $('puntaje-maximo');
const porcentajeSpan = $('porcentaje');
const btnReiniciar = $('btn-reiniciar');
const infoBienMain = $('info-bien');
const infoMalMain = $('info-mal');
const infoTotalMain = $('info-total');
const historialDiv = $('historial');

// ---------- INICIO ----------
async function init() {
    loadHistorialUI();
    try {
        materias = await cargarMaterias();           // lee materias.json
        // materias = MATERIAS_FIJAS;                // <- usar si pegaste el array directo
        populateMaterias();
    } catch (e) {
        console.error('Error cargando materias:', e);
        alert('No se pudo cargar la lista de materias.');
    }
}

function populateMaterias() {
    selectMateria.innerHTML = '';
    materias.forEach((m, idx) => {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = m.name;
        selectMateria.appendChild(opt);
    });
    selectMateria.addEventListener('change', populateArchivos);
    if (materias.length) selectMateria.selectedIndex = 0;
    populateArchivos();
}

function populateArchivos() {
    selectArchivo.innerHTML = '';
    const sel = materias[selectMateria.value];
    if (!sel) return;
    sel.files.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f;
        opt.textContent = f;
        selectArchivo.appendChild(opt);
    });
}

async function cargarPreguntas() {
    const materia = materias[selectMateria.value];
    const archivo = selectArchivo.value;
    if (!materia || !archivo) return alert('Seleccioná materia y archivo');

    const path = `materias/${encodeURIComponent(materia.name)}/${encodeURIComponent(archivo)}`;
    const res = await fetch(path);
    if (!res.ok) return alert('No se pudo cargar el archivo');
    const txt = await res.text();
    preguntas = parsePreguntas(txt);

    ordenPreguntas = preguntas.map((_, i) => i);
    shuffle(ordenPreguntas);

    preguntas.forEach(q => {
        q.opciones = [
            ...q.correctas.map(t => ({ text: t, correct: true })),
            ...q.incorrectas.map(t => ({ text: t, correct: false }))
        ];
        shuffle(q.opciones);
    });

    infoTotalMain.textContent = preguntas.length;
    infoBienMain.textContent = '0';
    infoMalMain.textContent = '0';
    puntaje = 0;
    puntajeMax = preguntas.length;
    puntajeAcumulado.textContent = puntaje.toFixed(2);
    totalSpan.textContent = preguntas.length;
    indiceSpan.textContent = 0;
    pantallaInicial.classList.remove('hidden');
    quizArea.classList.add('hidden');
    resultadoDiv.classList.add('hidden');

    alert('Preguntas cargadas: ' + preguntas.length);
}

function renderPregunta(pos) {
    if (pos < 0 || pos >= ordenPreguntas.length) return;
    const q = preguntas[ordenPreguntas[pos]];
    indiceSpan.textContent = (pos + 1).toString();
    textoPregunta.textContent = q.texto;
    formOpciones.innerHTML = '';
    q.opciones.forEach((op, i) => {
        const wrapper = document.createElement('label');
        wrapper.className = 'flex items-center gap-3 p-2 border rounded cursor-pointer hover:bg-gray-50';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.name = 'opcion';
        cb.value = i;
        cb.dataset.correct = op.correct ? '1' : '0';
        const span = document.createElement('span');
        span.textContent = op.text;
        wrapper.appendChild(cb);
        wrapper.appendChild(span);
        formOpciones.appendChild(wrapper);
    });
}

function evaluarPregunta(pos) {
    const q = preguntas[ordenPreguntas[pos]];
    const checkboxes = Array.from(formOpciones.querySelectorAll('input[name="opcion"]'));
    const selected = checkboxes.filter(c => c.checked);
    const selectedCorrect = selected.filter(s => s.dataset.correct === '1').length;
    const totalCorrect = q.correctas.length || 1;

    const puntos = selectedCorrect / totalCorrect;
    const bienPrev = Number(infoBienMain.textContent);
    const malPrev = Number(infoMalMain.textContent);
    if (selectedCorrect === totalCorrect && selected.length === totalCorrect) {
        infoBienMain.textContent = (bienPrev + 1).toString();
    } else {
        infoMalMain.textContent = (malPrev + 1).toString();
    }
    puntaje += puntos;
    puntajeAcumulado.textContent = puntaje.toFixed(2);
}

function terminar() {
    quizArea.classList.add('hidden');
    resultadoDiv.classList.remove('hidden');
    pantallaInicial.classList.remove('hidden');
    pantallaInicial.scrollIntoView({ behavior: 'smooth' });
    pantallaResultado.textContent = puntaje.toFixed(2);
    puntajeMaximoSpan.textContent = puntajeMax.toString();
    porcentajeSpan.textContent = ((puntaje / puntajeMax) * 100).toFixed(1) + '%';

    const materia = materias[selectMateria.value]?.name || '---';
    const archivo = selectArchivo.value || '---';
    const entry = {
        fecha: new Date().toISOString(),
        materia, archivo,
        puntaje: Number(puntaje.toFixed(2)),
        max: puntajeMax,
        porcentaje: Number(((puntaje / puntajeMax) * 100).toFixed(1))
    };
    historial.unshift(entry);
    if (historial.length > 50) historial.pop();
    localStorage.setItem('historial_cuestionarios', JSON.stringify(historial));
    loadHistorialUI();
}

function loadHistorialUI() {
    historialDiv.innerHTML = '';
    historial.forEach(h => {
        const d = document.createElement('div');
        d.className = 'p-2 rounded border';
        d.innerHTML = `<div class="text-xs text-gray-500">${new Date(h.fecha).toLocaleString()}</div>
                   <div class="text-sm font-semibold">${h.materia} — ${h.archivo}</div>
                   <div class="text-sm">${h.puntaje} / ${h.max} — ${h.porcentaje}%</div>`;
        historialDiv.appendChild(d);
    });
}

// ---------- EVENTOS ----------
btnCargar.addEventListener('click', cargarPreguntas);

btnEmpezar.addEventListener('click', () => {
    if (!preguntas.length) return alert('Primero cargá preguntas');
    indice = 0;
    puntaje = 0;
    infoBienMain.textContent = '0';
    infoMalMain.textContent = '0';
    pantallaInicial.classList.add('hidden');
    quizArea.classList.remove('hidden');
    resultadoDiv.classList.add('hidden');
    renderPregunta(indice);
});

btnSiguiente.addEventListener('click', e => {
    e.preventDefault();
    if (!preguntas.length) return;
    evaluarPregunta(indice);
    indice++;
    if (indice >= preguntas.length) terminar();
    else renderPregunta(indice);
});

btnAnterior.addEventListener('click', e => {
    e.preventDefault();
    if (indice === 0) return;
    indice--;
    renderPregunta(indice);
});

btnReiniciar.addEventListener('click', () => {
    preguntas = [];
    ordenPreguntas = [];
    indice = 0;
    puntaje = 0;
    infoTotalMain.textContent = '0';
    infoBienMain.textContent = '0';
    infoMalMain.textContent = '0';
    pantallaInicial.classList.remove('hidden');
    quizArea.classList.add('hidden');
    resultadoDiv.classList.add('hidden');
});

init();


