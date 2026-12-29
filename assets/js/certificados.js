/* Fundación Construyendo Futuro — certificados.js
   Solicitud de certificados en tres pasos: datos, código y certificado listo.
   Habla con el flujo de n8n cuya dirección está en data-api. JavaScript vanilla, sin dependencias.
   No guarda datos personales en el navegador ni los pone en la dirección de la página. */
(function () {
  'use strict';

  var card = document.querySelector('[data-cert]');
  if (!card) return;

  var API = card.getAttribute('data-api');
  var CORREO_AYUDA = 'contacto@fundacionconstruyendofuturo.org';
  var MAX_INTENTOS = 5;   // igual que en el flujo
  var AVISO_SOLICITUDES = 5; // desde esta solicitud con el mismo documento se avisa; no bloquea nada
  var MAX_CODIGOS = 3;    // por hora y por correo; el flujo mantiene sus propios límites
  var ESPERA_REENVIO = 60; // segundos antes de poder pedir otro código

  var pasos = card.querySelectorAll('[data-paso]');
  var formDatos = card.querySelector('[data-paso="datos"]');
  var formCodigo = card.querySelector('[data-paso="codigo"]');
  var inputDoc = card.querySelector('#num-doc');
  var tipoDoc = card.querySelector('#tipo-doc');
  var inputFecha = card.querySelector('#fecha-exp');
  var inputCorreo = card.querySelector('#correo');
  var autoriza = card.querySelector('#autoriza');
  var inputCodigo = card.querySelector('#codigo');
  var btnConfirmar = formCodigo.querySelector('[type="submit"]');
  var btnReenviar = card.querySelector('[data-reenviar]');
  var btnPista = card.querySelector('[data-pista-pedir]');
  var cajaPista = card.querySelector('[data-pista]');
  var plantillaPista = card.querySelector('[data-pista-plantilla]');
  var avisoIntentos = card.querySelector('[data-aviso-intentos]');
  var estadoDatos = formDatos.querySelector('.form-status');
  var estadoCodigo = formCodigo.querySelector('.form-status');

  var solicitud = null;  // datos de la solicitud en curso; vive solo en memoria
  var intentos = 0;
  var envios = Object.create(null); // por correo: hora de cada código pedido en esta visita; solo en memoria
  var solicitudesPorDocumento = Object.create(null); // solicitudes enviadas en esta visita, sin importar el correo; solo en memoria
  var reloj = null;
  var ocupado = false;

  /* ---------- Utilidades ---------- */
  function hoy() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  inputFecha.max = hoy();

  function marcar(el, mensaje) {
    var caja = el.closest('.field') || el.closest('.consent');
    var err = caja.querySelector('.error');
    caja.classList.toggle('has-error', !!mensaje);
    err.textContent = mensaje || '';
    if (mensaje) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    return !mensaje;
  }

  function avisar(el, mensaje, esError) {
    el.textContent = mensaje || '';
    el.classList.toggle('is-error', !!esError);
  }

  function mostrar(nombre) {
    pasos.forEach(function (p) { p.hidden = p.getAttribute('data-paso') !== nombre; });
    var titulo = card.querySelector('[data-paso="' + nombre + '"] h2');
    titulo.focus();
    card.scrollIntoView({ block: 'nearest' });
  }

  function trabajando(boton, texto) {
    var antes = boton.textContent;
    ocupado = true;
    boton.disabled = true;
    boton.textContent = texto;
    return function () { ocupado = false; boton.disabled = false; boton.textContent = antes; };
  }

  // Devuelve la respuesta en JSON. El error lleva .servidor = true si el flujo respondió con una falla.
  function enviar(ruta, datos, segundos) {
    var corte = new AbortController();
    var t = setTimeout(function () { corte.abort(); }, segundos * 1000);
    return fetch(API + ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify(datos),
      signal: corte.signal
    }).then(function (r) {
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.servidor = true; throw e; }
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }

  /* ---------- Paso 1: datos ---------- */
  function limpiarDocumento() { return inputDoc.value.replace(/[^0-9a-z]/gi, '').toUpperCase(); }

  var reglas = [
    [inputDoc, function () {
      var v = limpiarDocumento();
      if (!v) return 'Escribe tu número de documento.';
      if (tipoDoc.value === 'pasaporte') return /^[0-9A-Z]{4,20}$/.test(v) ? '' : 'Revisa el número de tu pasaporte.';
      return /^\d{4,12}$/.test(v) ? '' : 'Escribe solo los números de tu documento.';
    }],
    [inputFecha, function () {
      if (!inputFecha.value) return 'Escribe la fecha de expedición completa: día, mes y año.';
      if (inputFecha.value > hoy()) return 'La fecha de expedición no puede ser futura.';
      return inputFecha.value < '1930-01-01' ? 'Revisa el año de la fecha de expedición.' : '';
    }],
    [inputCorreo, function () {
      var v = inputCorreo.value.trim();
      if (!v) return 'Escribe tu correo.';
      return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]{2,}$/.test(v) ? '' : 'Escribe un correo válido, por ejemplo nombre@correo.com.';
    }],
    [autoriza, function () { return autoriza.checked ? '' : 'Necesitamos tu autorización para procesar la solicitud.'; }]
  ];

  reglas.forEach(function (r) {
    r[0].addEventListener(r[0].type === 'checkbox' ? 'change' : 'input', function () {
      if (r[0].getAttribute('aria-invalid')) marcar(r[0], r[1]());
    });
  });

  // El límite se cuenta por correo: uno nuevo empieza de cero y uno ya usado sigue con su conteo.
  function puedePedirCodigo(correo) {
    var haceUnaHora = Date.now() - 3600000;
    envios[correo] = (envios[correo] || []).filter(function (h) { return h > haceUnaHora; });
    return envios[correo].length < MAX_CODIGOS;
  }

  function pedirCodigo() {
    return enviar('fcf-cert2-solicitar', solicitud, 30).then(function (r) {
      if (!r || r.ok !== true) { var e = new Error('Respuesta inesperada'); e.servidor = true; throw e; }
      (envios[solicitud.correo] = envios[solicitud.correo] || []).push(Date.now());
      solicitudesPorDocumento[solicitud.documento] = (solicitudesPorDocumento[solicitud.documento] || 0) + 1;
      limpiarPista();
      intentos = 0;
      inputCodigo.value = '';
      marcar(inputCodigo, '');
      btnConfirmar.disabled = false;
      iniciarEspera();
    });
  }

  // El aviso es igual para todos: no dice cuántos intentos quedan ni si la persona está bloqueada.
  function pintarAvisoIntentos() {
    var muchas = !!solicitud && solicitudesPorDocumento[solicitud.documento] >= AVISO_SOLICITUDES;
    avisoIntentos.textContent = muchas
      ? 'Ya hiciste varios intentos. Si no te llegó ningún código, es posible que debas esperar 24 horas para intentarlo de nuevo. Si necesitas ayuda, escríbenos a ' + CORREO_AYUDA + '.'
      : '';
  }

  formDatos.addEventListener('submit', function (e) {
    e.preventDefault();
    if (ocupado) return;
    avisar(estadoDatos, '');
    var malos = reglas.filter(function (r) { return !marcar(r[0], r[1]()); });
    if (malos.length) { malos[0][0].focus(); return; }

    var nueva = {
      documento: limpiarDocumento(),
      fecha_verificacion: inputFecha.value,
      tipo: formDatos.querySelector('input[name="tipo"]:checked').value,
      correo: inputCorreo.value.trim().toLowerCase(),
      autorizo_datos: true
    };
    card.querySelector('[data-correo]').textContent = nueva.correo;

    if (formDatos.querySelector('[name="empresa_web"]').value) { mostrar('codigo'); return; } // robot: no se envía
    if (!puedePedirCodigo(nueva.correo)) {
      avisar(estadoDatos, 'Ya pediste 3 códigos. Espera una hora para pedir otro.', true);
      return;
    }

    solicitud = nueva;
    var listo = trabajando(formDatos.querySelector('[type="submit"]'), 'Enviando…');
    pedirCodigo().then(function () {
      avisar(estadoCodigo, '');
      mostrar('codigo');
      pintarAvisoIntentos();
    }).catch(function () {
      avisar(estadoDatos, 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo. Si sigue igual, escríbenos a ' + CORREO_AYUDA + '.', true);
    }).finally(listo);
  });

  /* ---------- Paso 2: código ---------- */
  function iniciarEspera() {
    clearInterval(reloj);
    var fin = Date.now() + ESPERA_REENVIO * 1000;
    function pintar() {
      var faltan = Math.ceil((fin - Date.now()) / 1000);
      btnReenviar.disabled = faltan > 0;
      btnReenviar.textContent = faltan > 0 ? 'Enviar otro código (' + faltan + ' s)' : 'Enviar otro código';
      if (faltan <= 0) clearInterval(reloj);
    }
    pintar();
    reloj = setInterval(pintar, 1000);
  }

  inputCodigo.addEventListener('input', function () {
    inputCodigo.value = inputCodigo.value.replace(/\D/g, '').slice(0, 6);
    if (inputCodigo.getAttribute('aria-invalid')) marcar(inputCodigo, '');
  });

  btnReenviar.addEventListener('click', function () {
    if (ocupado || !solicitud) return;
    if (!puedePedirCodigo(solicitud.correo)) {
      avisar(estadoCodigo, 'Ya pediste 3 códigos. Espera una hora para pedir otro.', true);
      return;
    }
    limpiarPista();
    avisar(estadoCodigo, 'Enviando otro código…');
    ocupado = true;
    btnReenviar.disabled = true;
    pedirCodigo().then(function () {
      avisar(estadoCodigo, 'Listo. Usa el código más reciente: el anterior ya no sirve.');
      pintarAvisoIntentos();
      inputCodigo.focus();
    }).catch(function () {
      btnReenviar.disabled = false;
      avisar(estadoCodigo, 'No pudimos enviar otro código. Revisa tu conexión e inténtalo de nuevo.', true);
    }).finally(function () { ocupado = false; });
  });

  function volverADatos() {
    limpiarPista();
    avisar(estadoDatos, '');
    mostrar('datos');
  }

  card.querySelector('[data-volver]').addEventListener('click', function () {
    if (ocupado) return;
    volverADatos();
  });

  /* ---------- Paso 2: pista del correo registrado ---------- */
  // La pista llega lista del flujo (por ejemplo aur•••••@gmail.com). Aquí no se recorta ni se calcula:
  // solo se muestra, y se escribe siempre con textContent.
  function limpiarPista() {
    cajaPista.textContent = '';
    btnPista.hidden = false;
  }

  function avisarPista(mensaje, esError) {
    var p = document.createElement('p');
    p.className = esError ? 'form-status cert-texto is-error' : 'cert-texto';
    p.textContent = mensaje;
    cajaPista.textContent = '';
    cajaPista.appendChild(p);
  }

  function deletrear(texto) {
    var nombres = { '.': 'punto', '-': 'guion', '_': 'guion bajo', '+': 'más' };
    return texto.split('').map(function (c) { return nombres[c] || c; }).join(' ');
  }

  // Los puntos de la pista se leen mal en voz alta. Devuelve la misma pista dicha con palabras,
  // o '' si no tiene la forma esperada (entonces se deja que el lector lea la pista tal cual).
  function pistaEnPalabras(pista) {
    var m = /^([^\s@•*]*)[•*]+([^\s@•*]*)@([^\s@•*]+\.[^\s@•*]+)$/.exec(pista);
    if (!m) return '';
    var texto = m[1] ? 'empieza por ' + deletrear(m[1]) : 'empieza con letras ocultas';
    if (m[2]) texto += ', sigue con letras ocultas y luego ' + deletrear(m[2]);
    return texto + ' y termina en arroba ' + m[3].split('.').join(' punto ');
  }

  function mostrarPista(pista) {
    var caja = plantillaPista.content.firstElementChild.cloneNode(true);
    var vista = caja.querySelector('[data-pista-vista]');
    var leida = caja.querySelector('[data-pista-leida]');
    var arroba = pista.lastIndexOf('@');
    if (arroba > 0) { // en pantallas angostas el correo solo se parte antes de la arroba
      vista.appendChild(document.createTextNode(pista.slice(0, arroba)));
      vista.appendChild(document.createElement('wbr'));
      vista.appendChild(document.createTextNode(pista.slice(arroba)));
    } else {
      vista.textContent = pista;
    }
    var palabras = pistaEnPalabras(pista);
    if (palabras) { vista.setAttribute('aria-hidden', 'true'); leida.textContent = palabras; }
    caja.querySelector('[data-pista-otro]').addEventListener('click', function () {
      if (ocupado) return;
      volverADatos();
      inputCorreo.focus();
      inputCorreo.select();
    });
    cajaPista.textContent = '';
    cajaPista.appendChild(caja);
    btnPista.hidden = true; // con la pista a la vista no se vuelve a consultar
    caja.focus();
  }

  btnPista.addEventListener('click', function () {
    if (ocupado || !solicitud) return;
    cajaPista.textContent = '';
    var listo = trabajando(btnPista, 'Buscando…');
    enviar('fcf-cert2-pista', { documento: solicitud.documento, fecha_verificacion: solicitud.fecha_verificacion }, 30).then(function (r) {
      if (!r || r.ok !== true) { var e = new Error('Respuesta inesperada'); e.servidor = true; throw e; }
      var pista = typeof r.pista === 'string' ? r.pista.trim() : '';
      if (pista && pista.length <= 120) { mostrarPista(pista); return; }
      avisarPista('No podemos mostrarte una pista. Revisa tu documento, la fecha de expedición y el correo no deseado. Si sigue igual, escríbenos a ' + CORREO_AYUDA + '.');
    }).catch(function () {
      avisarPista('No pudimos consultar la pista. Revisa tu conexión e inténtalo de nuevo.', true);
    }).finally(function () {
      listo();
      // el botón estuvo desactivado: si el foco se quedó sin dueño, vuelve a él
      if (!btnPista.hidden && (document.activeElement === document.body || !document.activeElement)) btnPista.focus();
    });
  });

  formCodigo.addEventListener('submit', function (e) {
    e.preventDefault();
    if (ocupado || !solicitud) return;
    avisar(estadoCodigo, '');
    if (!/^\d{6}$/.test(inputCodigo.value)) {
      marcar(inputCodigo, 'Escribe los 6 números del código.');
      inputCodigo.focus();
      return;
    }

    var listo = trabajando(btnConfirmar, 'Generando tu certificado…');
    avisar(estadoCodigo, 'Esto puede tardar unos segundos. No cierres la página.');
    var agotado = false;
    enviar('fcf-cert2-verificar', { documento: solicitud.documento, codigo: inputCodigo.value }, 60).then(function (r) {
      avisar(estadoCodigo, '');
      if (r && r.ok === true) { terminar(r); return; }
      intentos++;
      agotado = intentos >= MAX_INTENTOS;
      marcar(inputCodigo, agotado
        ? 'Llegaste al límite de 5 intentos. Pide otro código.'
        : 'El código no es correcto o ya venció. Revísalo o pide otro.');
      inputCodigo.focus();
      inputCodigo.select();
    }).catch(function (err) {
      avisar(estadoCodigo, err.servidor
        ? 'No pudimos generar tu certificado. Escríbenos a ' + CORREO_AYUDA + ' y lo revisamos.'
        : 'Se cortó la conexión. Tu certificado puede estar en camino: revisa tu correo antes de pedir otro código.', true);
    }).finally(function () {
      listo();
      if (agotado) btnConfirmar.disabled = true;
    });
  });

  /* ---------- Paso 3: listo ---------- */
  function terminar(r) {
    var enlace = card.querySelector('[data-enlace]');
    var url = String(r.url || '');
    var seguro = [API + 'fcf-cert2-ver?c=', 'https://verificar.auraproject.com.co/fcf?c=']
  .some(function (base) { return url.indexOf(base) === 0; });; // solo se abre un enlace del propio flujo
    enlace.hidden = !seguro;
    if (seguro) enlace.href = url; else enlace.removeAttribute('href');
    card.querySelector('[data-entrega]').textContent = r.correo_enviado
      ? 'Lo enviamos en PDF a ' + (r.correo || 'tu correo') + '. Si no lo ves, revisa la carpeta de correo no deseado.'
      : (seguro
        ? 'No pudimos enviarlo a tu correo. Ábrelo aquí y guárdalo en tu equipo.'
        : 'No pudimos enviarlo a tu correo. Escríbenos a ' + CORREO_AYUDA + '.');
    clearInterval(reloj);
    limpiarPista();
    delete solicitudesPorDocumento[solicitud.documento]; // certificado generado: ese documento empieza de cero
    solicitud = null;
    pintarAvisoIntentos();
    inputCodigo.value = '';
    mostrar('listo');
  }

  card.querySelector('[data-otra]').addEventListener('click', function () {
    formDatos.reset();
    tipoDoc.dispatchEvent(new Event('change')); // main.js ajusta el teclado
    reglas.forEach(function (r) { marcar(r[0], ''); });
    limpiarPista();
    avisar(estadoDatos, '');
    mostrar('datos');
  });
})();
