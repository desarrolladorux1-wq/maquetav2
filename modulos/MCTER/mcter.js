(function () {
  const $ = id => document.getElementById(id);
  const elementos = {
    formulario: $('filtrosMcter'), buscar: $('buscarCodigoMcter'), regional: $('filtroRegional'), provincial: $('filtroProvincial'), distrital: $('filtroDistrital'),
    empresa: $('filtroEmpresa'), periodo: $('filtroPeriodo'), estado: $('filtroEstado'), contador: $('contadorMcter'),
    resumenGeneral: $('resumenGeneralMcter'), fichaSistema: $('fichaSistemaMcter'), cerrarDetalle: $('cerrarDetalleMcter'),
    fichaHogar: $('fichaHogarMcter'), cerrarHogar: $('cerrarHogarMcter'), hogarCodigo: $('hogarCodigo'), hogarFamilia: $('hogarFamilia'),
    fichaBeneficiario: $('fichaBeneficiarioMcter'), cerrarBeneficiario: $('cerrarBeneficiarioMcter'), datosBeneficiario: $('datosBeneficiarioMcter'),
    hogarDepartamento: $('hogarDepartamento'), hogarProvincia: $('hogarProvincia'), hogarDistrito: $('hogarDistrito'), hogarIntegrantes: $('hogarIntegrantes'), hogarPrioridad: $('hogarPrioridad'), hogarCoordenadas: $('hogarCoordenadas'),
    resumenTotal: $('resumenTotal'), resumenOperativos: $('resumenOperativos'), resumenObservados: $('resumenObservados'), resumenInactivos: $('resumenInactivos'),
    resumenCompensados: $('resumenCompensados'), resumenZonas: $('resumenZonas'), resumenSuministros: $('resumenSuministros'),
    botonMapas: $('botonMapasMcter'), botonCapas: $('botonCapasMcter'), botonTematicos: $('botonTematicosMcter'),
    panelMapas: $('panelMapasMcter'), panelCapas: $('panelCapasMcter'), panelTematicos: $('panelTematicosMcter'), activarCalor: $('activarCalorMcter'),
    tablero: document.querySelector('.tablero-mcter'), detallePanel: $('detalleMcter'), alternarPanel: $('alternarPanelMcter'), herramientas: $('herramientasMcter'), abrirHerramientas: $('abrirHerramientasMcter'), panelHerramientas: $('panelHerramientasMcter'),
    modalProceso: $('modalProcesoMcter'), tituloModal: $('tituloModalMcter'), descripcionModal: $('descripcionModalMcter'), sobrelineaModal: $('sobrelineaModalMcter'), contenidoModal: $('contenidoModalMcter'),
    generarReporte: $('generarReporteMcter'), modalExportacion: $('modalExportacionMcter'), resumenExportacion: $('resumenExportacionMcter'),
    alcanceExportacion: $('alcanceExportacionMcter'), cantidadExportacion: $('cantidadExportacionMcter'), confirmarExportacion: $('confirmarExportacionMcter'),
    datosDetalle: $('datosDetalleMcter'), tipo: $('detalleTipo'), codigo: $('detalleCodigo'), estadoDetalle: $('detalleEstadoMcter'),
    departamento: $('detalleDepartamentoMcter'), provincia: $('detalleProvinciaMcter'), distrito: $('detalleDistritoMcter'), coordenadas: $('detalleCoordenadasMcter'),
    tecnologia: $('detalleTecnologia'), capacidad: $('detalleCapacidad'), inversor: $('detalleInversor'), bateria: $('detalleBateria'), instalacion: $('detalleInstalacion'),
    mantenimiento: $('detalleMantenimiento'), sincronizacion: $('detalleSincronizacion'), opex: $('detalleOpex'), observacion: $('detalleObservacion')
  };
  const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  let registros = [];
  let mapa;
  let marcadores;
  let capaBaseActual;
  let capaCalor;
  let capaSeleccion;
  let seleccionExportacion = [];
  let haySeleccionExportacion = false;
  let herramientaMapa = '';
  let puntosPoligono = [];
  let centroCirculo = null;
  let trazoTemporal = null;
  const bases = {};
  const estadosVisibles = new Set(['Compensado','Pendiente','Suspendido']);
  const capasExtra = { beneficiarios: null, hogares: null, concesiones: null };
  const capasExtraActivas = new Set();

  function unicos(datos, propiedad) { return [...new Set(datos.map(item => item[propiedad]))].sort((a,b) => a.localeCompare(b, 'es')); }
  function llenar(select, valores, inicial, formatear = valor => valor) {
    const actual = select.value;
    select.replaceChildren(new Option(inicial, ''));
    valores.forEach(valor => select.add(new Option(formatear(valor), valor)));
    if (valores.includes(actual)) select.value = actual;
  }
  function nombreMes(valor) { const [anio, mes] = valor.split('-'); return `${meses[Number(mes)-1]} ${anio}`; }

  function actualizarGeografia() {
    llenar(elementos.regional, unicos(registros, 'departamento'), 'Todos los departamentos');
    const provincias = registros.filter(item => !elementos.regional.value || item.departamento === elementos.regional.value);
    llenar(elementos.provincial, unicos(provincias, 'provincia'), 'Todas las provincias');
    const distritos = provincias.filter(item => !elementos.provincial.value || item.provincia === elementos.provincial.value);
    llenar(elementos.distrital, unicos(distritos, 'distrito'), 'Todos los distritos');
  }

  function filtrar() {
    const busqueda = elementos.buscar.value.trim().toLocaleLowerCase('es');
    return registros.filter(item =>
      (!busqueda || [item.codigo, item.nombre, item.dni, item.suministro, item.departamento, item.provincia, item.distrito].some(valor => String(valor).toLocaleLowerCase('es').includes(busqueda))) &&
      (!elementos.regional.value || item.departamento === elementos.regional.value) &&
      (!elementos.provincial.value || item.provincia === elementos.provincial.value) &&
      (!elementos.distrital.value || item.distrito === elementos.distrital.value) &&
      (!elementos.empresa.value || item.empresa === elementos.empresa.value) &&
      (!elementos.periodo.value || item.periodo === elementos.periodo.value) &&
      (!elementos.estado.value || item.estado === elementos.estado.value)
    );
  }

  function puntoEnPoligono(lat,lng,puntos) {
    let dentro=false;
    for(let i=0,j=puntos.length-1;i<puntos.length;j=i++){
      const xi=puntos[i].lng, yi=puntos[i].lat, xj=puntos[j].lng, yj=puntos[j].lat;
      const cruza=((yi>lat)!==(yj>lat))&&(lng<(xj-xi)*(lat-yi)/(yj-yi)+xi);
      if(cruza)dentro=!dentro;
    }
    return dentro;
  }

  function limpiarTrazoTemporal() {
    if(trazoTemporal){ capaSeleccion.removeLayer(trazoTemporal); trazoTemporal=null; }
  }

  function mostrarSeleccionMapa(datos, tipo) {
    if (!document.getElementById('resultadoSeleccionMcter')) {
      elementos.resumenGeneral.insertAdjacentHTML('afterend', '<section class="resultado-seleccion-mapa" id="resultadoSeleccionMcter" hidden><header><div><small>SELECCIÓN EN EL MAPA</small><h2>Beneficiarios encontrados</h2><p id="textoSeleccionMcter">—</p></div><button id="limpiarSeleccionMcter" type="button">Limpiar</button></header><div class="lista-seleccion-mcter" id="listaSeleccionMcter" aria-label="Listado de beneficiarios seleccionados"></div></section>');
      document.getElementById('limpiarSeleccionMcter').addEventListener('click', limpiarSeleccionMapa);
    }
    document.getElementById('textoSeleccionMcter').textContent = `${datos.length} beneficiarios dentro de la selección por ${tipo}.`;
    const escapar = valor => String(valor ?? '').replace(/[&<>'"]/g, caracter => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[caracter]);
    const lista = document.getElementById('listaSeleccionMcter');
    lista.innerHTML = datos.length
      ? datos.map(item => `<button class="item-seleccion-mcter" type="button" data-codigo="${escapar(item.codigo)}"><span class="estado-seleccion-mcter estado-${escapar(item.estado).toLowerCase()}"></span><span><b>${escapar(item.nombre)}</b><small>${escapar(item.codigo)} · ${escapar(item.distrito)}, ${escapar(item.departamento)}</small></span><em>${escapar(item.estado)}</em></button>`).join('')
      : '<p class="sin-resultados-seleccion-mcter">No hay beneficiarios dentro del área seleccionada.</p>';
    lista.querySelectorAll('[data-codigo]').forEach(boton => boton.addEventListener('click', () => {
      const beneficiario = datos.find(item => item.codigo === boton.dataset.codigo);
      if (beneficiario) abrirDetalleBeneficiarioModal(beneficiario);
    }));
    elementos.resumenGeneral.hidden = true;
    document.getElementById('resultadoSeleccionMcter').hidden = false;
    elementos.detallePanel.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function limpiarSeleccionMapa() {
    capaSeleccion.clearLayers(); seleccionExportacion=[]; haySeleccionExportacion=false; herramientaMapa=''; centroCirculo=null; puntosPoligono=[];
    mapa.getContainer().style.cursor='';
    const resultado = document.getElementById('resultadoSeleccionMcter');
    if (resultado) resultado.hidden = true;
    elementos.resumenGeneral.hidden = false;
  }

  function activarHerramientaMapa(tipo,boton) {
    const desactivar=herramientaMapa===tipo;
    if(capaSeleccion)capaSeleccion.clearLayers();
    seleccionExportacion=[];haySeleccionExportacion=false;
    herramientaMapa=desactivar?'':tipo;
    puntosPoligono=[];
    centroCirculo=null;
    limpiarTrazoTemporal();
    const dibujando=herramientaMapa==='poligono'||herramientaMapa==='circulo';
    mapa.getContainer().style.cursor=dibujando?'crosshair':'';
    dibujando?mapa.doubleClickZoom.disable():mapa.doubleClickZoom.enable();
    elementos.panelHerramientas.querySelectorAll('[data-tool="seleccionar"],[data-tool="poligono"],[data-tool="circulo"]').forEach(item=>item.classList.toggle('activo',dibujando&&item===boton));
  }

  function seleccionarRegistro(item,acumular=false) {
    haySeleccionExportacion=true;
    if(acumular){
      const indice=seleccionExportacion.findIndex(registro=>registro.codigo===item.codigo);
      if(indice>=0)seleccionExportacion.splice(indice,1);else seleccionExportacion.push(item);
    } else seleccionExportacion=[item];
  }

  function configurarSeleccionMapa() {
    capaSeleccion=L.layerGroup().addTo(mapa);
    document.addEventListener('keydown',evento=>{if(evento.key!=='Escape')return;evento.preventDefault();limpiarSeleccionMapa();document.querySelectorAll('[data-herramienta-mapa],[data-herramienta]').forEach(b=>b.classList.remove('activo'));document.querySelectorAll('dialog[open]').forEach(modal=>modal.close());mapa.doubleClickZoom.enable();mapa.setView([-9.2,-75.2],5);});
    mapa.on('click',evento=>{
      if(herramientaMapa==='poligono'){
        const ultimo=puntosPoligono[puntosPoligono.length-1];
        if(ultimo&&mapa.distance(ultimo,evento.latlng)<5)return;
        puntosPoligono.push(evento.latlng);
        limpiarTrazoTemporal();
        trazoTemporal=L.polyline(puntosPoligono,{color:'#397fa7',weight:3,dashArray:null}).addTo(capaSeleccion);
      } else if(herramientaMapa==='circulo'){
        if(!centroCirculo){centroCirculo=evento.latlng;return;}
        const radio=centroCirculo.distanceTo(evento.latlng);
        limpiarTrazoTemporal();
        L.circle(centroCirculo,{radius:radio,color:'#397fa7',weight:3,fillColor:'#55add0',fillOpacity:.16}).addTo(capaSeleccion);
        seleccionExportacion=filtrar().filter(item=>centroCirculo.distanceTo(L.latLng(item.lat,item.lng))<=radio);
        haySeleccionExportacion=true;
        mostrarSeleccionMapa(seleccionExportacion, 'círculo');
        centroCirculo=null;herramientaMapa='';mapa.getContainer().style.cursor='';
      }
    });
    mapa.on('mousemove',evento=>{
      if(herramientaMapa==='poligono'&&puntosPoligono.length){
        limpiarTrazoTemporal();
        trazoTemporal=L.polyline([...puntosPoligono,evento.latlng],{color:'#397fa7',weight:3}).addTo(capaSeleccion);
      } else if(herramientaMapa==='circulo'&&centroCirculo){
        limpiarTrazoTemporal();
        trazoTemporal=L.circle(centroCirculo,{radius:centroCirculo.distanceTo(evento.latlng),color:'#397fa7',weight:3,fillOpacity:.08}).addTo(capaSeleccion);
      }
    });
    mapa.on('dblclick',evento=>{
      if(herramientaMapa!=='poligono'||puntosPoligono.length<3)return;
      // Leaflet entrega un evento de mapa: se debe detener su evento DOM interno.
      // Usar el objeto de Leaflet directamente impedía finalizar el polígono.
      if(evento.originalEvent) L.DomEvent.stop(evento.originalEvent);
      limpiarTrazoTemporal();
      L.polygon(puntosPoligono,{color:'#397fa7',weight:3,fillColor:'#55add0',fillOpacity:.16}).addTo(capaSeleccion);
      seleccionExportacion=filtrar().filter(item=>puntoEnPoligono(item.lat,item.lng,puntosPoligono));
      haySeleccionExportacion=true;
      mostrarSeleccionMapa(seleccionExportacion, 'polígono');
      puntosPoligono=[];herramientaMapa='';mapa.getContainer().style.cursor='';
      elementos.panelHerramientas.querySelectorAll('[data-tool="seleccionar"],[data-tool="poligono"],[data-tool="circulo"]').forEach(item=>item.classList.remove('activo'));
      mapa.doubleClickZoom.enable();
    });
  }

  function mostrarDetalle(item) {
    elementos.resumenGeneral.hidden = true;
    elementos.fichaHogar.hidden = true;
    elementos.fichaBeneficiario.hidden = true;
    elementos.fichaSistema.hidden = false;
    elementos.tipo.textContent = item.codigo;
    elementos.tipo.nextElementSibling.textContent = `${item.nombre} · ${item.empresa} · ${nombreMes(item.periodo)}`;
    elementos.datosDetalle.hidden = false;
    elementos.codigo.textContent = item.codigo;
    elementos.estadoDetalle.textContent = item.estado;
    elementos.estadoDetalle.className = item.estado === 'Compensado' ? 'estado-operativo' : item.estado === 'Pendiente' ? 'estado-observado' : 'estado-inactivo';
    elementos.departamento.textContent = item.departamento;
    elementos.provincia.textContent = item.provincia;
    elementos.distrito.textContent = item.distrito;
    elementos.coordenadas.textContent = `${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}`;
    elementos.tecnologia.textContent = item.nombre;
    elementos.capacidad.textContent = item.dni;
    elementos.inversor.textContent = item.suministro;
    elementos.bateria.textContent = item.empresa;
    elementos.instalacion.textContent = nombreMes(item.periodo);
    elementos.mantenimiento.textContent = item.fechaCompensacion;
    elementos.sincronizacion.textContent = item.tarifa;
    elementos.opex.textContent = `S/ ${item.montoCompensado.toFixed(2)}`;
    elementos.observacion.textContent = item.observacion;
    document.getElementById('detalleMcter').scrollTo({ top: 0, behavior: 'smooth' });
  }

  function abrirDetalleBeneficiarioModal(item) {
    const escapar = valor => String(valor ?? '—').replace(/[&<>'"]/g, caracter => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[caracter]);
    const datos = [
      ['Código MCTER', item.codigo], ['Estado de compensación', item.estado],
      ['DNI', item.dni], ['N.° de suministro', item.suministro],
      ['Departamento', item.departamento], ['Provincia', item.provincia],
      ['Distrito', item.distrito], ['Empresa distribuidora', item.empresa],
      ['Período compensado', nombreMes(item.periodo)], ['Monto compensado', `S/ ${Number(item.montoCompensado || 0).toFixed(2)}`],
      ['Fecha de compensación', item.fechaCompensacion], ['Tarifa eléctrica', item.tarifa], ['Observación', item.observacion]
    ];
    elementos.sobrelineaModal.textContent = 'INFORMACIÓN DEL BENEFICIARIO';
    elementos.tituloModal.textContent = item.nombre;
    elementos.descripcionModal.textContent = `${item.codigo} · ${item.departamento}, ${item.provincia}.`;
    elementos.contenidoModal.innerHTML = `<div class="detalle-beneficiario-modal-mcter">${datos.map(([etiqueta, valor]) => `<div${etiqueta === 'Observación' ? ' class="ancho"' : ''}><span>${escapar(etiqueta)}</span><strong>${escapar(valor)}</strong></div>`).join('')}</div><div class="acciones-proceso-mcter"><button type="button" data-cerrar-modal>Cerrar</button></div>`;
    const estiloPaulet = document.documentElement.dataset.tema === 'oscuro';
    const panelModal = elementos.modalProceso.querySelector(':scope > section');
    [panelModal, elementos.contenidoModal, ...elementos.contenidoModal.querySelectorAll('.detalle-beneficiario-modal-mcter > div')].forEach(elemento => {
      if (estiloPaulet) {
        elemento.style.setProperty('background', 'transparent', 'important');
        elemento.style.setProperty('background-image', 'none', 'important');
        elemento.style.setProperty('box-shadow', 'none', 'important');
      } else {
        elemento.style.removeProperty('background');
        elemento.style.removeProperty('background-image');
        elemento.style.removeProperty('box-shadow');
      }
    });
    elementos.modalProceso.hidden = false;
  }

  function mostrarHogar(item, lat, lng) {
    const numero = Number(item.codigo.replace(/\D/g, ''));
    const apellidos = ['Ramos','Quispe','Flores','Mendoza','Huamán','Torres','Chávez','Paredes'];
    elementos.resumenGeneral.hidden = true;
    elementos.fichaSistema.hidden = true;
    elementos.fichaBeneficiario.hidden = true;
    elementos.fichaHogar.hidden = false;
    elementos.hogarCodigo.textContent = `HSE-${String(numero).padStart(5,'0')}`;
    elementos.hogarFamilia.textContent = `Familia ${apellidos[numero % apellidos.length]}`;
    elementos.hogarDepartamento.textContent = item.departamento;
    elementos.hogarProvincia.textContent = item.provincia;
    elementos.hogarDistrito.textContent = item.distrito;
    elementos.hogarIntegrantes.textContent = 2 + (numero % 6);
    elementos.hogarPrioridad.textContent = ['Alta','Media','Baja'][numero % 3];
    elementos.hogarCoordenadas.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    document.getElementById('detalleMcter').scrollTo({ top:0, behavior:'smooth' });
  }

  function mostrarBeneficiario(item, lat, lng) {
    const numero = Number(item.codigo.replace(/\D/g,''));
    const paternos = ['QUISPE','RAMOS','MENDOZA','FLORES','HUAMÁN','TORRES'];
    const maternos = ['FLORES','ROJAS','SOTO','DÍAZ','CASTRO','VARGAS'];
    const nombres = ['LUCIA ANDREA','MARÍA ELENA','CARLOS ALBERTO','JOSÉ LUIS','ROSA MILAGROS','ANA SOFÍA'];
    const conexion = 320 + (numero % 9) * 18.42;
    const datos = [
      ['Suministro', String(592000 + numero)], ['Apellido paterno', paternos[numero % paternos.length]], ['Apellido materno', maternos[numero % maternos.length]],
      ['Nombres', nombres[numero % nombres.length]], ['Dirección', `AA.HH. ${item.distrito} MZ ${1 + numero % 8} LT ${1 + numero % 15} SECTOR LOS ÁNGELES`],
      ['DNI', String(74200000 + numero)], ['Celular', String(950700000 + numero * 17).slice(0,9)], ['Localidad', item.distrito], ['Distrito', item.distrito],
      ['Provincia', item.provincia], ['Departamento', item.departamento], ['Código sistema de distribución eléctrica', `SED${String(100 + numero % 900).padStart(3,'0')}`],
      ['Tipo de conexión', numero % 2 ? 'Aérea' : 'Subterránea'], ['Número de hilos medidor', String(1 + numero % 3)], ['Potencia conectada kW', String(1 + numero % 4)],
      ['Fecha de emisión', `${String(1 + numero % 27).padStart(2,'0')}/${String(1 + numero % 12).padStart(2,'0')}/2025`], ['Comprobante de venta N°', `${10 + numero % 80}-${315000 + numero}`],
      ['Conexión', conexion.toFixed(2)], ['Rotura y resane de vereda', numero % 4 === 0 ? '85.00' : '0.00'], ['Murete', numero % 5 === 0 ? '120.00' : '0.00'],
      ['Mástil', numero % 6 === 0 ? '75.00' : '0.00'], ['Total', (conexion + (numero % 4 === 0 ? 85 : 0) + (numero % 5 === 0 ? 120 : 0) + (numero % 6 === 0 ? 75 : 0)).toFixed(2)],
      ['Coordenadas', `${lat.toFixed(5)}, ${lng.toFixed(5)}`]
    ];
    elementos.resumenGeneral.hidden = true;
    elementos.fichaSistema.hidden = true;
    elementos.fichaHogar.hidden = true;
    elementos.fichaBeneficiario.hidden = false;
    elementos.datosBeneficiario.replaceChildren();
    datos.forEach(([titulo,valor]) => {
      const bloque=document.createElement('div');
      if(['Dirección','Coordenadas'].includes(titulo)) bloque.className='dato-ancho';
      const dt=document.createElement('dt'); const dd=document.createElement('dd'); dt.textContent=titulo; dd.textContent=valor; bloque.append(dt,dd); elementos.datosBeneficiario.append(bloque);
    });
    document.getElementById('detalleMcter').scrollTo({ top:0, behavior:'smooth' });
  }

  function actualizarResumen(datos) {
    const contar = estado => datos.filter(item => item.estado === estado).length;
    const operativos = contar('Compensado');
    const observados = contar('Pendiente');
    const inactivos = contar('Suspendido');
    elementos.resumenTotal.textContent = datos.length;
    elementos.resumenOperativos.textContent = operativos;
    elementos.resumenObservados.textContent = observados;
    elementos.resumenInactivos.textContent = inactivos;
    elementos.resumenCompensados.textContent = operativos;
    elementos.resumenZonas.textContent = new Set(datos.map(item => item.distrito)).size;
    elementos.resumenSuministros.textContent = datos.length;
  }

  function actualizarMapa(ajustar = true) {
    const datos = filtrar();
    marcadores.clearLayers();
    datos.filter(item => estadosVisibles.has(item.estado)).forEach(item => {
      const clase = item.estado === 'Compensado' ? 'operativo' : item.estado === 'Pendiente' ? 'observado' : 'inactivo';
      const icono = L.divIcon({ className: `marker-mcter ${clase}`, iconSize: [18,18], iconAnchor: [9,9] });
      const marcador = L.marker([item.lat, item.lng], { icon: icono, registro: item });
      marcador.bindTooltip(`${item.codigo} · ${item.estado}`, { direction: 'top', offset: [0,-8] });
      marcador.on('click', evento => { seleccionarRegistro(item,evento.originalEvent?.ctrlKey); mostrarDetalle(item); });
      marcadores.addLayer(marcador);
    });
    elementos.contador.textContent = `${datos.length} beneficiarios visibles`;
    actualizarResumen(datos);
    actualizarCapasAdicionales(datos);
    actualizarMapaCalor(datos);
    if (ajustar && datos.length) {
      const limites = marcadores.getBounds();
      if (limites.isValid()) mapa.fitBounds(limites, { padding: [30,30], maxZoom: 12 });
    }
  }

  function iniciarMapa() {
    mapa = L.map('mapaMcter', { zoomControl: false }).setView([-9.2,-75.2], 5);
    L.control.zoom({ position: 'bottomleft' }).addTo(mapa);
    bases.osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap' });
    bases.satelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom:18, attribution:'Imágenes &copy; Esri' });
    capaBaseActual = bases.osm.addTo(mapa);
    marcadores = L.markerClusterGroup({ maxClusterRadius: 58, disableClusteringAtZoom: 13, iconCreateFunction(cluster) {
      return L.divIcon({ html: `<span>${cluster.getChildCount()}</span>`, className: 'cluster-mcter', iconSize: [46,46] });
    }});
    mapa.addLayer(marcadores);
    capaCalor = L.heatLayer([], {
      radius: 38,
      blur: 28,
      maxZoom: 11,
      minOpacity: .32,
      gradient: {
        0.15: '#315fc7',
        0.35: '#38a9df',
        0.55: '#42cf9a',
        0.72: '#f3d24b',
        0.86: '#f29a38',
        1: '#df3f4d'
      }
    });
    capasExtra.beneficiarios = L.layerGroup();
    capasExtra.hogares = L.layerGroup();
    fetch('../../geo/peru_departamentos_gadm41.json').then(r => r.json()).then(geo => {
      capasExtra.concesiones = L.geoJSON(geo, { interactive:false, style:{ color:'#735fc6', weight:2, fillColor:'#9278dc', fillOpacity:.1 } });
      if (capasExtraActivas.has('concesiones')) capasExtra.concesiones.addTo(mapa);
    });
    configurarSeleccionMapa();
  }

  function actualizarMapaCalor(datos) {
    if (!capaCalor) return;
    const puntos = datos.map(item => {
      const pesoEstado = item.estado === 'Compensado' ? .9 : item.estado === 'Pendiente' ? .68 : .45;
      return [Number(item.lat), Number(item.lng), pesoEstado];
    }).filter(punto => Number.isFinite(punto[0]) && Number.isFinite(punto[1]));
    capaCalor.setLatLngs(puntos);

    if (elementos.activarCalor.checked) {
      if (mapa.hasLayer(marcadores)) mapa.removeLayer(marcadores);
      if (!mapa.hasLayer(capaCalor)) capaCalor.addTo(mapa);
    } else {
      if (mapa.hasLayer(capaCalor)) mapa.removeLayer(capaCalor);
      if (!mapa.hasLayer(marcadores)) marcadores.addTo(mapa);
    }
  }

  function actualizarCapasAdicionales(datos) {
    if (!mapa || !capasExtra.beneficiarios) return;
    capasExtra.beneficiarios.clearLayers();
    capasExtra.hogares.clearLayers();
    const iconoBeneficiario = L.divIcon({ className:'icono-capa-mcter icono-beneficiario-mcter', html:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3"/><path d="M6.5 19c.8-4 2.6-6 5.5-6s4.7 2 5.5 6"/></svg>', iconSize:[26,26], iconAnchor:[13,13] });
    const iconoHogar = L.divIcon({ className:'icono-capa-mcter icono-hogar-mcter', html:'<svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7v9h-6v-6H9v6H3Z"/><path d="m13 7-3 5h3l-2 5 5-7h-3l2-3Z"/></svg>', iconSize:[30,30], iconAnchor:[15,15] });
    datos.forEach(item => {
      const lat=item.lat+.016; const lng=item.lng+.014;
      const marcador=L.marker([lat,lng],{icon:iconoBeneficiario,interactive:true}).bindTooltip(`Beneficiario · ${item.estado}`);
      marcador.on('click',()=>mostrarBeneficiario(item,lat,lng)); marcador.addTo(capasExtra.beneficiarios);
    });
    datos.filter(item => item.estado === 'Inactivo').forEach(item => {
      const lat = item.lat - .011;
      const lng = item.lng - .008;
      const marcador = L.marker([lat,lng], { icon:iconoHogar, interactive:true }).bindTooltip('Hogar sin electricidad');
      marcador.on('click', () => mostrarHogar(item,lat,lng));
      marcador.addTo(capasExtra.hogares);
    });
    ['beneficiarios','hogares'].forEach(nombre => {
      if (capasExtraActivas.has(nombre) && !mapa.hasLayer(capasExtra[nombre])) mapa.addLayer(capasExtra[nombre]);
    });
  }

  function cerrarPaneles(excepto) {
    [[elementos.panelMapas,elementos.botonMapas],[elementos.panelCapas,elementos.botonCapas],[elementos.panelTematicos,elementos.botonTematicos]].forEach(([panel,boton]) => {
      if (panel !== excepto) { panel.hidden=true; boton.setAttribute('aria-expanded','false'); }
    });
  }
  function alternarPanel(panel, boton) { const abrir=panel.hidden; cerrarPaneles(panel); panel.hidden=!abrir; boton.setAttribute('aria-expanded',String(abrir)); }

  elementos.regional.addEventListener('change', function () { elementos.provincial.value=''; elementos.distrital.value=''; actualizarGeografia(); actualizarMapa(); });
  elementos.provincial.addEventListener('change', function () { elementos.distrital.value=''; actualizarGeografia(); actualizarMapa(); });
  elementos.distrital.addEventListener('change', () => actualizarMapa());
  elementos.buscar.addEventListener('input', () => actualizarMapa(false));
  [elementos.empresa, elementos.periodo, elementos.estado].forEach(select => select.addEventListener('change', () => actualizarMapa()));
  elementos.formulario.addEventListener('submit', function (evento) { evento.preventDefault(); actualizarMapa(); });
  function posicionarAlternador(){
    if(elementos.tablero.classList.contains('panel-oculto')||innerWidth<=1100)return;
    const tableroRect=elementos.tablero.getBoundingClientRect();
    const mapaRect=elementos.tablero.querySelector('.mapa-mcter-panel').getBoundingClientRect();
    const panelRect=elementos.detallePanel.getBoundingClientRect();
    const centroSeparacion=((mapaRect.right+panelRect.left)/2)-tableroRect.left;
    elementos.alternarPanel.style.right='auto';
    elementos.alternarPanel.style.left=`${centroSeparacion}px`;
  }
  function ajustarAlturaTablero(){
    if(innerWidth<=1100){
      elementos.tablero.style.removeProperty('height');
      if(mapa) requestAnimationFrame(()=>mapa.invalidateSize());
      return;
    }
    const parteSuperior=elementos.tablero.getBoundingClientRect().top;
    const alturaDisponible=Math.max(460,Math.floor(innerHeight-parteSuperior-10));
    elementos.tablero.style.height=`${alturaDisponible}px`;
    if(mapa) requestAnimationFrame(()=>{
      mapa.invalidateSize();
      posicionarAlternador();
    });
  }
  elementos.alternarPanel.addEventListener('click',function(){const oculto=elementos.tablero.classList.toggle('panel-oculto');if(oculto){elementos.alternarPanel.style.removeProperty('left');elementos.alternarPanel.style.removeProperty('right');}else requestAnimationFrame(posicionarAlternador);elementos.alternarPanel.setAttribute('aria-expanded',String(!oculto));elementos.alternarPanel.setAttribute('aria-label',oculto?'Mostrar panel derecho':'Ocultar panel derecho');setTimeout(()=>{mapa.invalidateSize();posicionarAlternador();},280);});
  window.addEventListener('resize',()=>{ajustarAlturaTablero();posicionarAlternador();});
  new ResizeObserver(posicionarAlternador).observe(elementos.tablero);
  const observadorAltura=new ResizeObserver(ajustarAlturaTablero);
  observadorAltura.observe(document.querySelector('.filtros-mcter'));
  observadorAltura.observe(document.querySelector('.cabecera-modulo'));
  elementos.botonMapas.addEventListener('click', () => alternarPanel(elementos.panelMapas,elementos.botonMapas));
  elementos.botonCapas.addEventListener('click', () => alternarPanel(elementos.panelCapas,elementos.botonCapas));
  elementos.botonTematicos.addEventListener('click', () => alternarPanel(elementos.panelTematicos,elementos.botonTematicos));
  elementos.activarCalor.addEventListener('change', function () {
    actualizarMapaCalor(filtrar());
    elementos.botonTematicos.classList.toggle('activo', this.checked);
  });
  elementos.panelMapas.addEventListener('change', function(evento){ if(!evento.target.matches('input[type="radio"]')) return; mapa.removeLayer(capaBaseActual); capaBaseActual=bases[evento.target.value].addTo(mapa); capaBaseActual.bringToBack(); });
  elementos.panelCapas.addEventListener('change', function(evento){
    const base=evento.target.dataset.base;if(base){mapa.removeLayer(capaBaseActual);capaBaseActual=bases[base].addTo(mapa);capaBaseActual.bringToBack();document.querySelector('[name="mapaBaseMcter"][value="'+base+'"]').checked=true;return;}
    const estado=evento.target.dataset.estado; const capa=evento.target.dataset.capa;
    if(estado){ evento.target.checked ? estadosVisibles.add(estado) : estadosVisibles.delete(estado); actualizarMapa(false); }
    if(capa){ evento.target.checked ? capasExtraActivas.add(capa) : capasExtraActivas.delete(capa); const layer=capasExtra[capa]; if(layer){ evento.target.checked ? layer.addTo(mapa) : mapa.removeLayer(layer); } }
  });
  document.addEventListener('click', evento => { if(!evento.target.closest('.controles-mapa-mcter,.panel-capa-mcter')) cerrarPaneles(); });
  elementos.cerrarDetalle.addEventListener('click', function () {
    elementos.fichaSistema.hidden = true;
    elementos.resumenGeneral.hidden = false;
    document.getElementById('detalleMcter').scrollTo({ top: 0, behavior: 'smooth' });
  });
  elementos.cerrarHogar.addEventListener('click', function () {
    elementos.fichaHogar.hidden = true;
    elementos.resumenGeneral.hidden = false;
    document.getElementById('detalleMcter').scrollTo({ top:0, behavior:'smooth' });
  });
  elementos.cerrarBeneficiario.addEventListener('click', function () {
    elementos.fichaBeneficiario.hidden = true;
    elementos.resumenGeneral.hidden = false;
    document.getElementById('detalleMcter').scrollTo({ top:0, behavior:'smooth' });
  });

  const empresasTransferenciasMcter=['Adinelsa','Chavimochic','CVC Energía','Edelsa','Egepsa','Eilhicha','Electro Oriente','Electro Pangoa','Electro Puno','Electro Sur Este','Electro Tocache','Electro Ucayali','Electrocentro','Electronoroeste','Emseusa','Esempat','Hidrandina','Sersa','Acciona.org Perú'];
  function abrirSeguimientoResoluciones() {
    const opcionesEmpresa=empresasTransferenciasMcter.map(empresa=>`<option>${empresa}</option>`).join('');
    const fila=(empresa='',montos=['','',''])=>`<tr><td><select class="campo-modal-mcter" data-empresa-desembolso><option value="">Seleccionar empresa</option>${opcionesEmpresa.replace(`>${empresa}</option>`,` selected>${empresa}</option>`)}</select></td>${montos.map(monto=>`<td><input class="campo-modal-mcter monto-transferencia-mcter" type="number" min="0" step="0.01" inputmode="decimal" value="${monto}" aria-label="Monto mensual"></td>`).join('')}<td class="total-transferencia-mcter">S/ 0.00</td><td><button type="button" class="quitar-fila-transferencia-mcter" data-eliminar-fila-desembolso aria-label="Eliminar fila">×</button></td></tr>`;
    elementos.sobrelineaModal.textContent = 'SEGUIMIENTO DIGITAL DE RESOLUCIONES';
    elementos.tituloModal.textContent = 'Resoluciones y desembolsos';
    elementos.descripcionModal.textContent = 'Registro de resoluciones de Osinergmin y programación de transferencias por empresa distribuidora.';
    elementos.contenidoModal.innerHTML = `
      <div class="seguimiento-resoluciones-mcter">
        <section class="bloque-proceso-mcter carga-resolucion-mcter">
          <div class="cabecera-bloque-mcter"><div><small>NUEVO REGISTRO</small><h3>Registrar resolución</h3></div><span>Base integrada</span></div>
          <div class="form-resolucion-mcter form-resolucion-carga-mcter">
            <label>Número de resolución<input id="numeroResolucion" class="campo-modal-mcter" value="OSINERGMIN-184-2026"></label>
            <label>Fecha<input id="fechaResolucion" class="campo-modal-mcter" type="date" value="2026-07-18"></label>
            <label class="boton-cargar-transferencias-mcter boton-cargar-resolucion-mcter">Subir archivo<input id="archivoTransferenciasMcter" type="file" accept="application/pdf"></label>
            <button class="boton-proceso-mcter boton-procesamiento-carga-mcter" type="button" data-procesar-carga>Procesamiento de carga</button>
          </div>
        </section>
        <section class="bloque-proceso-mcter transferencias-mcter">
          <div class="cabecera-bloque-mcter"><div><small>PROGRAMACIÓN DE TRANSFERENCIAS</small><h3>Montos mensuales por empresa</h3></div><button type="button" data-agregar-fila-desembolso>Agregar empresa</button></div>
          <div class="configuracion-transferencias-mcter">
            <label>Período desde<input id="periodoInicioTransferenciasMcter" class="campo-modal-mcter" type="date" value="2026-02-04"></label>
            <label>Período hasta<input id="periodoFinTransferenciasMcter" class="campo-modal-mcter" type="date" value="2026-04-30"></label>
            <label>Fecha límite 1<input id="fechaTransferencia1Mcter" class="campo-modal-mcter fecha-transferencia-mcter" type="date" value="2026-03-15"></label>
            <label>Fecha límite 2<input id="fechaTransferencia2Mcter" class="campo-modal-mcter fecha-transferencia-mcter" type="date" value="2026-04-15"></label>
            <label>Fecha límite 3<input id="fechaTransferencia3Mcter" class="campo-modal-mcter fecha-transferencia-mcter" type="date" value="2026-05-15"></label>
          </div>
          <div class="tabla-transferencias-mcter"><table><thead><tr><th>Empresa</th><th class="fecha-transferencia-cabecera" data-fecha-transferencia="1">15/03/2026</th><th class="fecha-transferencia-cabecera" data-fecha-transferencia="2">15/04/2026</th><th class="fecha-transferencia-cabecera" data-fecha-transferencia="3">15/05/2026</th><th>Total trimestre (S/)</th><th aria-label="Acciones"></th></tr></thead><tbody id="filasTransferenciasMcter">${fila('Adinelsa',[1776119.91,1776119.91,1776119.91])}${fila('Chavimochic',[51468.92,51468.92,51468.92])}</tbody></table></div>
          <p class="nota-modal-mcter" id="estadoCargaTransferenciasMcter">Puedes cargar un PDF para completar la tabla automáticamente.</p>
          <div class="acciones-proceso-mcter acciones-transferencias-mcter"><button class="boton-proceso-mcter" data-registrar-resolucion type="button">Registrar resolución</button></div>
          <p class="nota-modal-mcter" id="estadoResolucionMcter">Completa los datos para registrar una resolución.</p>
        </section>
      </div>`;
    elementos.modalProceso.hidden = false;
    actualizarTransferenciasMcter();
  }

  function formatearFechaTransferenciaMcter(valor){if(!valor)return 'Fecha';const [anio,mes,dia]=valor.split('-');return `${dia}/${mes}/${anio}`;}
  function actualizarTransferenciasMcter(){
    const tabla=$('filasTransferenciasMcter');if(!tabla)return;
    document.querySelectorAll('.fecha-transferencia-cabecera').forEach(cabecera=>{const campo=$(`fechaTransferencia${cabecera.dataset.fechaTransferencia}Mcter`);cabecera.textContent=formatearFechaTransferenciaMcter(campo?.value);});
    tabla.querySelectorAll('tr').forEach(fila=>{const total=[...fila.querySelectorAll('.monto-transferencia-mcter')].reduce((acumulado,campo)=>acumulado+Number(campo.value||0),0);fila.querySelector('.total-transferencia-mcter').textContent=`S/ ${total.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2})}`;});
  }
  function agregarFilaTransferenciaMcter(){const tabla=$('filasTransferenciasMcter');if(!tabla)return;const opciones=[...document.querySelectorAll('[data-empresa-desembolso] option')].map(opcion=>`<option value="${opcion.value}">${opcion.textContent}</option>`).join('');tabla.insertAdjacentHTML('beforeend',`<tr><td><select class="campo-modal-mcter" data-empresa-desembolso>${opciones}</select></td><td><input class="campo-modal-mcter monto-transferencia-mcter" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Monto mensual"></td><td><input class="campo-modal-mcter monto-transferencia-mcter" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Monto mensual"></td><td><input class="campo-modal-mcter monto-transferencia-mcter" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Monto mensual"></td><td class="total-transferencia-mcter">S/ 0.00</td><td><button type="button" class="quitar-fila-transferencia-mcter" data-eliminar-fila-desembolso aria-label="Eliminar fila">×</button></td></tr>`);}
  function montoDesdePdfMcter(valor){const limpio=valor.replace(/\s/g,'');return Number(limpio.includes(',')?limpio.replace(/\./g,'').replace(',','.'):limpio.replace(/,/g,''));}
  function fechaDesdePdfMcter(valor){const partes=valor.match(/(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/);return partes?`${partes[3]}-${partes[2].padStart(2,'0')}-${partes[1].padStart(2,'0')}`:'';}
  function normalizarTextoPdfMcter(texto){return texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function periodoDesdePdfMcter(texto){const meses={enero:'01',febrero:'02',marzo:'03',abril:'04',mayo:'05',junio:'06',julio:'07',agosto:'08',setiembre:'09',septiembre:'09',octubre:'10',noviembre:'11',diciembre:'12'},coincidencia=texto.match(/per[ií]odo\s+del\s+(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+de\s+(\d{4})\s+al\s+(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+de\s+(\d{4})/i);if(!coincidencia)return[];const [,diaInicio,mesInicio,anioInicio,diaFin,mesFin,anioFin]=coincidencia,inicio=meses[mesInicio.toLowerCase()],fin=meses[mesFin.toLowerCase()];return inicio&&fin?[`${anioInicio}-${inicio}-${diaInicio.padStart(2,'0')}`,`${anioFin}-${fin}-${diaFin.padStart(2,'0')}`]:[];}
  function aplicarTransferenciasPdfMcter(registros,fechas,periodo=[]){
    const tabla=$('filasTransferenciasMcter');if(!tabla||!registros.length)return;
    const primeraFila=tabla.querySelector('tr');tabla.innerHTML=primeraFila.outerHTML;
    registros.forEach((registro,indice)=>{if(indice>0)agregarFilaTransferenciaMcter();const fila=tabla.rows[indice];fila.querySelector('[data-empresa-desembolso]').value=registro.empresa;fila.querySelectorAll('.monto-transferencia-mcter').forEach((campo,posicion)=>campo.value=registro.montos[posicion]??'');});
    fechas.slice(0,3).forEach((fecha,indice)=>{const campo=$(`fechaTransferencia${indice+1}Mcter`);if(campo&&fecha)campo.value=fecha;});periodo.forEach((fecha,indice)=>{const campo=$(indice===0?'periodoInicioTransferenciasMcter':'periodoFinTransferenciasMcter');if(campo&&fecha)campo.value=fecha;});actualizarTransferenciasMcter();
  }
  async function leerPdfTransferenciasMcter(archivo){
    const estado=$('estadoCargaTransferenciasMcter');if(!archivo)return;
    if(!window.pdfjsLib){estado.textContent='No se pudo iniciar el lector de PDF. Inténtalo nuevamente.';return;}
    try{
      estado.textContent='Leyendo la tabla del PDF…';
      const documento=await window.pdfjsLib.getDocument({data:new Uint8Array(await archivo.arrayBuffer()),disableWorker:true}).promise, lineas=[];
      for(let pagina=1;pagina<=documento.numPages;pagina++){const contenido=await (await documento.getPage(pagina)).getTextContent(),porLinea=new Map();contenido.items.forEach(item=>{const y=Math.round(item.transform[5]/3)*3;if(!porLinea.has(y))porLinea.set(y,[]);porLinea.get(y).push(item);});porLinea.forEach(items=>lineas.push(items.sort((a,b)=>a.transform[4]-b.transform[4]).map(item=>item.str).join(' ')));}
      const texto=lineas.join(' '),fechas=[...texto.matchAll(/\b\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}\b/g)].map(resultado=>fechaDesdePdfMcter(resultado[0])).filter(Boolean),periodo=periodoDesdePdfMcter(texto),registros=[];
      lineas.forEach(linea=>{const empresa=empresasTransferenciasMcter.find(nombre=>linea.toLocaleLowerCase('es').includes(nombre.toLocaleLowerCase('es')));if(!empresa)return;const montos=(linea.match(/\d{1,3}(?:[ .]\d{3})*(?:[,.]\d{2})|\d+(?:[,.]\d{2})/g)||[]).map(montoDesdePdfMcter).filter(Number.isFinite);if(montos.length>=3)registros.push({empresa,montos:montos.slice(0,3)});});
      if(!registros.length){const textoNormalizado=normalizarTextoPdfMcter(texto);empresasTransferenciasMcter.forEach((empresa,indice)=>{const inicio=textoNormalizado.indexOf(normalizarTextoPdfMcter(empresa));if(inicio<0)return;const siguientes=empresasTransferenciasMcter.slice(indice+1).map(nombre=>textoNormalizado.indexOf(normalizarTextoPdfMcter(nombre),inicio+empresa.length)).filter(posicion=>posicion>=0),fin=siguientes.length?Math.min(...siguientes):texto.length,fragmento=texto.slice(inicio,fin),montos=(fragmento.match(/\d{1,3}(?:[ .]\d{3})*(?:[,.]\d{2})|\d+(?:[,.]\d{2})/g)||[]).map(montoDesdePdfMcter).filter(Number.isFinite);if(montos.length>=3)registros.push({empresa,montos:montos.slice(0,3)});});}
      const unicos=registros.filter((registro,indice)=>registros.findIndex(item=>item.empresa===registro.empresa)===indice);if(!unicos.length)throw new Error('No se identificaron filas de empresas y montos en el PDF.');aplicarTransferenciasPdfMcter(unicos,fechas,periodo);estado.textContent=`Se cargaron ${unicos.length} empresa${unicos.length===1?'':'s'} desde ${archivo.name}.`;
    }catch(error){console.error(error);estado.textContent='No se pudo leer la tabla del PDF. Verifica que el archivo contenga texto seleccionable.';}
  }

  function abrirModalProceso(tipo, coordenada) {
    if (tipo === 'dger') { abrirSeguimientoResoluciones(); return; }
    // DGER y FICEF no proporcionan coordenadas; este valor evita que la
    // plantilla de "Nuevo punto" interrumpa la apertura de esos modales.
    coordenada = coordenada || { lat: 0, lng: 0 };
    const plantillas={
      dger:{sobrelinea:'PROCESAMIENTO DE RESOLUCIONES DGER',titulo:'Importación de datos',descripcion:'Carga de archivos Excel para automatizar morosidad y cargos RER.',contenido:`<div class="contenido-proceso-mcter"><div class="bloque-proceso-mcter"><h3>Excel</h3><div class="archivo-mcter"><label>Archivo Excel de resoluciones DGER<input id="archivoDger" type="file" accept=".xlsx,.xls"></label><button class="boton-proceso-mcter" data-procesar="dger" type="button">Procesar archivo</button></div></div><div class="bloque-proceso-mcter"><h3>Resultados del procesamiento · Automático</h3><div class="resultados-mcter"><div><span>Morosidad</span><strong id="dgerMorosidad">S/ 0</strong></div><div><span>Cargo RER</span><strong id="dgerCargo">S/ 0</strong></div><div><span>Registros</span><strong id="dgerRegistros">0</strong></div></div><p class="nota-modal-mcter" id="notaDger">Selecciona un archivo Excel para iniciar el procesamiento.</p></div></div>`},
      ficef:{sobrelinea:'ANEXO 4 · FICEF',titulo:'Validación automática para reembolso',descripcion:'Validación del Excel Anexo 4 contra los datos de FICEF.',contenido:`<div class="contenido-proceso-mcter"><div class="bloque-proceso-mcter"><h3>Carga del Excel Anexo 4 · SEAL Arequipa</h3><div class="archivo-mcter"><label>Archivo Excel Anexo 4<input id="archivoFicef" type="file" accept=".xlsx,.xls"></label><button class="boton-proceso-mcter" data-procesar="ficef" type="button">Validar contra FICEF</button></div><p class="nota-modal-mcter">Base de referencia: Sociedad Eléctrica del Sur Oeste S.A. - SEAL · Arequipa · FICEF.</p></div><div class="bloque-proceso-mcter"><h3>Resultados de validación · Automático</h3><div class="resultados-mcter"><div><span>Registros</span><strong id="ficefRegistros">0</strong></div><div><span>Coinciden</span><strong id="ficefCoinciden">0</strong></div><div><span>Observados</span><strong id="ficefObservados">0</strong></div><div><span>Diferencia</span><strong id="ficefDiferencia">S/ 0.00</strong></div></div><p class="nota-modal-mcter">Empresa: SEAL Arequipa · Regla: Suministro + Código sistema + Total S/ · Estado: <b id="estadoFicef">Pendiente de carga</b></p></div><div class="acciones-proceso-mcter"><button type="button" data-cerrar-modal>Cerrar</button><button type="button">Generar sustento</button></div></div>`},
      beneficiario:{sobrelinea:'CARGA MASIVA',titulo:'Cargar beneficiarios MCTER',descripcion:'Descarga el formato, completa los registros y súbelos en Excel. También puedes agregar filas directamente en la tabla.',contenido:`<div class="contenido-proceso-mcter"><section class="bloque-proceso-mcter carga-beneficiarios-mcter"><div class="cabecera-bloque-mcter"><div><small>FORMATO DE CARGA</small><h3>Beneficiarios</h3></div><span>XLSX / XLS</span></div><div class="archivo-mcter archivo-beneficiarios-mcter"><label class="selector-archivo-beneficiarios-mcter"><span><b>Seleccionar archivo Excel</b><small id="nombreArchivoBeneficiariosMcter">XLSX o XLS · Ningún archivo seleccionado</small></span><input id="archivoBeneficiariosMcter" type="file" accept=".xlsx,.xls"></label><button type="button" data-descargar-formato-beneficiarios>Descargar formato</button><button class="boton-proceso-mcter" data-leer-beneficiarios type="button">Subir Excel</button></div><p class="nota-modal-mcter" id="estadoCargaBeneficiariosMcter">El formato debe contener suministro, nombre, ubigeo, estado y DNI.</p><div class="cabecera-tabla-beneficiarios-mcter"><strong>Registros de beneficiarios</strong><button type="button" data-agregar-beneficiario-fila>Agregar registro</button></div><div class="tabla-carga-beneficiarios-mcter" id="tablaCargaBeneficiariosMcter"><table><thead><tr><th>Suministro / N.º de cuenta</th><th>Nombre del beneficiario</th><th>Ubigeo</th><th>Estado del beneficiario</th><th>DNI</th><th aria-label="Acciones"></th></tr></thead><tbody id="filasBeneficiariosMcter"></tbody></table></div></section><div class="acciones-proceso-mcter"><button type="button" data-cerrar-modal>Cerrar</button></div></div>`}
    };
    const p=plantillas[tipo];elementos.sobrelineaModal.textContent=p.sobrelinea;elementos.tituloModal.textContent=p.titulo;elementos.descripcionModal.textContent=p.descripcion;elementos.contenidoModal.innerHTML=p.contenido;elementos.modalProceso.hidden=false;
  }
  function cerrarModalProceso(){elementos.modalProceso.hidden=true;}
  function escaparHtmlMcter(valor){return String(valor??'').replace(/[&<>"']/g,caracter=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[caracter]));}
  const columnasBeneficiariosMcter=['Suministro / N.º de cuenta','Nombre del beneficiario','Ubigeo','Estado del beneficiario','DNI'];
  function filaBeneficiarioMcter(valores={}){return `<tr>${columnasBeneficiariosMcter.map(columna=>`<td><input class="campo-modal-mcter" value="${escaparHtmlMcter(valores[columna]||'')}" aria-label="${escaparHtmlMcter(columna)}"></td>`).join('')}<td><button type="button" class="quitar-fila-transferencia-mcter" data-eliminar-beneficiario-fila aria-label="Eliminar registro">×</button></td></tr>`;}
  function normalizarEncabezadoMcter(valor){return String(valor||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function mostrarFilasBeneficiariosMcter(filas){const cuerpo=$('filasBeneficiariosMcter');if(!cuerpo)return;cuerpo.innerHTML=filas.map(fila=>filaBeneficiarioMcter(fila)).join('');}
  function valorColumnaBeneficiarioMcter(fila,columna){const claves=Object.keys(fila),normalizado=normalizarEncabezadoMcter(columna),clave=claves.find(item=>{const encabezado=normalizarEncabezadoMcter(item);if(normalizado.includes('suministro'))return encabezado.includes('suministro')||encabezado.includes('cuenta');if(normalizado.includes('nombre'))return encabezado.includes('nombre');if(normalizado.includes('ubigeo'))return encabezado.includes('ubigeo');if(normalizado.includes('estado'))return encabezado.includes('estado');return encabezado==='dni'||encabezado.includes('documento');});return clave?fila[clave]:'';}
  function descargarFormatoBeneficiariosMcter(){if(!window.XLSX)return;const hoja=window.XLSX.utils.aoa_to_sheet([columnasBeneficiariosMcter]),libro=window.XLSX.utils.book_new();hoja['!cols']=[24,30,22,24,14].map(wch=>({wch}));window.XLSX.utils.book_append_sheet(libro,hoja,'Beneficiarios');window.XLSX.writeFile(libro,'formato_carga_beneficiarios_mcter.xlsx');}
  async function leerExcelBeneficiariosMcter(archivo){
    const estado=$('estadoCargaBeneficiariosMcter');if(!archivo)return;
    if(!window.XLSX){estado.textContent='No se pudo iniciar el lector de Excel.';return;}
    try{estado.textContent='Leyendo registros del Excel…';const libro=window.XLSX.read(await archivo.arrayBuffer(),{type:'array'}),hoja=libro.Sheets[libro.SheetNames[0]],filas=window.XLSX.utils.sheet_to_json(hoja,{defval:''});if(!filas.length)throw new Error('El archivo no contiene registros.');mostrarFilasBeneficiariosMcter(filas.slice(0,100).map(fila=>Object.fromEntries(columnasBeneficiariosMcter.map(columna=>[columna,valorColumnaBeneficiarioMcter(fila,columna)]))));estado.textContent=`Se cargaron ${filas.length.toLocaleString('es-PE')} registro${filas.length===1?'':'s'} de ${archivo.name}.`;}catch(error){console.error(error);estado.textContent='No se pudo leer el Excel. Verifica que el archivo tenga una hoja con encabezados.';}
  }
  const columnasExportacion=[
    ['Código MCTER','codigo'],['Beneficiario','nombre'],['DNI','dni'],['N.° suministro','suministro'],
    ['Estado de compensación','estado'],['Empresa distribuidora','empresa'],['Período','periodo'],
    ['Departamento','departamento'],['Provincia','provincia'],['Distrito','distrito'],['Latitud','lat'],['Longitud','lng'],
    ['Tarifa','tarifa'],['Monto compensado','montoCompensado'],['Fecha de compensación','fechaCompensacion'],['Observación','observacion']
  ];
  function datosParaExportar(){
    const filtrados=filtrar();
    if(!haySeleccionExportacion)return filtrados;
    const codigos=new Set(seleccionExportacion.map(item=>item.codigo));
    return filtrados.filter(item=>codigos.has(item.codigo));
  }
  function descripcionFiltrosExportacion(){
    const filtros=[elementos.regional.value&&`Departamento: ${elementos.regional.value}`,elementos.provincial.value&&`Provincia: ${elementos.provincial.value}`,elementos.distrital.value&&`Distrito: ${elementos.distrital.value}`,elementos.empresa.value&&`Empresa: ${elementos.empresa.value}`,elementos.periodo.value&&`Período: ${nombreMes(elementos.periodo.value)}`,elementos.estado.value&&`Estado: ${elementos.estado.value}`].filter(Boolean);
    return filtros.length?filtros.join(' · '):'Todos los filtros';
  }
  function abrirExportacion(){
    const datos=datosParaExportar();
    elementos.alcanceExportacion.textContent=!haySeleccionExportacion?'Todos los registros filtrados':seleccionExportacion.length===1?'Registro seleccionado':'Selección realizada en el mapa';
    elementos.cantidadExportacion.textContent=datos.length.toLocaleString('es-PE');
    elementos.resumenExportacion.textContent=`${descripcionFiltrosExportacion()}. El archivo incluirá únicamente ${datos.length} registro${datos.length===1?'':'s'}.`;
    elementos.modalExportacion.hidden=false;document.body.style.overflow='hidden';
  }
  function cerrarExportacion(){elementos.modalExportacion.hidden=true;document.body.style.overflow='';}
  function filasExportacion(datos){return datos.map(item=>Object.fromEntries(columnasExportacion.map(([titulo,clave])=>[titulo,item[clave]??''])));}
  function descargarBlob(contenido,tipo,nombre){const enlace=document.createElement('a');enlace.href=URL.createObjectURL(new Blob([contenido],{type:tipo}));enlace.download=nombre;enlace.click();setTimeout(()=>URL.revokeObjectURL(enlace.href),1000);}
  function exportarCsv(datos){const filas=[columnasExportacion.map(([titulo])=>titulo),...datos.map(item=>columnasExportacion.map(([,clave])=>item[clave]??''))];const contenido=filas.map(fila=>fila.map(valor=>`"${String(valor).replaceAll('"','""')}"`).join(',')).join('\n');descargarBlob('\ufeff'+contenido,'text/csv;charset=utf-8','reporte_mcter.csv');}
  function exportarXlsx(datos){if(!window.XLSX){exportarCsv(datos);return;}const libro=XLSX.utils.book_new(),hoja=XLSX.utils.json_to_sheet(filasExportacion(datos));hoja['!cols']=columnasExportacion.map(([titulo])=>({wch:Math.max(14,titulo.length+2)}));XLSX.utils.book_append_sheet(libro,hoja,'MCTER');XLSX.writeFile(libro,'reporte_mcter.xlsx');}
  function cargarImagenReporte(ruta){return fetch(ruta).then(r=>r.blob()).then(blob=>new Promise(resolve=>{const lector=new FileReader();lector.onload=()=>resolve(lector.result);lector.readAsDataURL(blob);}));}
  async function exportarPdf(datos){
    if(!window.jspdf?.jsPDF){window.print();return;}
    const {jsPDF}=window.jspdf,doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
    try{const [fise,paulet]=await Promise.all([cargarImagenReporte('../../img/logo_fise.png'),cargarImagenReporte('../../img/logo_paulet.png')]);doc.addImage(fise,'PNG',15,8,18,18);doc.addImage(paulet,'PNG',43,8,30,18);}catch(_){}
    doc.setDrawColor(44,158,198);doc.setLineWidth(1.2);doc.line(15,30,282,30);doc.setFontSize(17);doc.setTextColor(25,35,55);doc.text('MCTER · Reporte de beneficiarios',15,40);doc.setFontSize(9);doc.setTextColor(105,120,145);doc.text(descripcionFiltrosExportacion(),15,47);
    doc.autoTable({startY:53,head:[columnasExportacion.map(([titulo])=>titulo)],body:datos.map(item=>columnasExportacion.map(([,clave])=>item[clave]??'')),styles:{fontSize:5.2,cellPadding:1.2,overflow:'linebreak'},headStyles:{fillColor:[28,125,154],textColor:255},alternateRowStyles:{fillColor:[239,247,250]},margin:{left:7,right:7}});
    doc.save('reporte_mcter.pdf');
  }
  elementos.modalProceso.addEventListener('click',function(evento){
    if(evento.target.closest('[data-cerrar-modal]')) cerrarModalProceso();
    if(evento.target.closest('[data-registrar-resolucion]')) {
      const numero=$('numeroResolucion').value.trim(); const fecha=$('fechaResolucion').value;
      if(!numero||!fecha){$('estadoResolucionMcter').textContent='Completa el número y la fecha de la resolución.';return;}
      $('estadoResolucionMcter').textContent=`Resolución ${numero} registrada correctamente.`;
    }
    if(evento.target.closest('[data-leer-beneficiarios]')) {const archivo=$('archivoBeneficiariosMcter');if(!archivo.files.length){archivo.click();return;}leerExcelBeneficiariosMcter(archivo.files[0]);}
    if(evento.target.closest('[data-descargar-formato-beneficiarios]')) descargarFormatoBeneficiariosMcter();
    if(evento.target.closest('[data-agregar-beneficiario-fila]')) {const cuerpo=$('filasBeneficiariosMcter');cuerpo.insertAdjacentHTML('beforeend',filaBeneficiarioMcter());}
    if(evento.target.closest('[data-eliminar-beneficiario-fila]')) evento.target.closest('tr')?.remove();
    if(evento.target.closest('[data-agregar-fila-desembolso]')) {agregarFilaTransferenciaMcter();actualizarTransferenciasMcter();}
    if(evento.target.closest('[data-eliminar-fila-desembolso]')) {const fila=evento.target.closest('tr');if(fila&&$('filasTransferenciasMcter').rows.length>1)fila.remove();actualizarTransferenciasMcter();}
    if(evento.target.closest('[data-procesar-carga]')) {const archivo=$('archivoTransferenciasMcter');if(!archivo.files.length){archivo.click();return;}leerPdfTransferenciasMcter(archivo.files[0]);}
  });
  elementos.modalProceso.addEventListener('input',function(evento){if(evento.target.matches('.monto-transferencia-mcter,.fecha-transferencia-mcter'))actualizarTransferenciasMcter();});
  elementos.modalProceso.addEventListener('change',function(evento){if(evento.target.id==='archivoTransferenciasMcter')leerPdfTransferenciasMcter(evento.target.files[0]);if(evento.target.id==='archivoBeneficiariosMcter'){const nombre=$('nombreArchivoBeneficiariosMcter');if(nombre)nombre.textContent=evento.target.files[0]?.name||'XLSX o XLS · Ningún archivo seleccionado';leerExcelBeneficiariosMcter(evento.target.files[0]);}});
  elementos.modalProceso.addEventListener('submit',function(evento){evento.preventDefault();cerrarModalProceso();});
  elementos.generarReporte.addEventListener('click',abrirExportacion);
  elementos.modalExportacion.querySelectorAll('[data-cerrar-exportacion]').forEach(boton=>boton.addEventListener('click',cerrarExportacion));
  elementos.confirmarExportacion.addEventListener('click',async function(){
    const datos=datosParaExportar(),formato=document.querySelector('input[name="formatoExportacionMcter"]:checked').value;
    elementos.confirmarExportacion.disabled=true;elementos.confirmarExportacion.textContent='Generando…';
    try{if(formato==='csv')exportarCsv(datos);else if(formato==='xlsx')exportarXlsx(datos);else await exportarPdf(datos);cerrarExportacion();}
    finally{elementos.confirmarExportacion.disabled=false;elementos.confirmarExportacion.textContent='Generar reporte';}
  });
  elementos.abrirHerramientas.addEventListener('click',function(){const abrir=elementos.panelHerramientas.hidden;elementos.panelHerramientas.hidden=!abrir;elementos.abrirHerramientas.setAttribute('aria-expanded',String(abrir));});
  elementos.panelHerramientas.addEventListener('click',function(evento){
    const boton=evento.target.closest('[data-tool]');if(!boton)return;const tool=boton.dataset.tool;
    if(['seleccionar','poligono','circulo'].includes(tool)){activarHerramientaMapa(tool,boton);return;}
    if(tool==='carrusel'){
      elementos.panelHerramientas.classList.remove('ampliado');
      elementos.panelHerramientas.querySelectorAll('[data-tool="ampliar"]').forEach(b=>{b.title='Ampliar';b.classList.remove('activo');});
      elementos.panelHerramientas.querySelectorAll('.pagina-herramientas-mcter').forEach(p=>p.classList.toggle('activa'));
      return;
    }
    if(tool==='ampliar'){
      const ampliado=elementos.panelHerramientas.classList.toggle('ampliado');
      elementos.panelHerramientas.querySelectorAll('[data-tool="ampliar"]').forEach(b=>{b.title=ampliado?'Contraer':'Ampliar';b.classList.toggle('activo',ampliado);});
      return;
    }
    if(tool==='mover'){boton.classList.add('activo');return;}
    if(tool==='dger'){abrirModalProceso(tool);return;}
    if(tool==='beneficiario'){elementos.panelHerramientas.hidden=true;abrirModalProceso('beneficiario');return;}
    boton.classList.toggle('activo');
  });
  let arrastreHerramientas=null;
  elementos.panelHerramientas.addEventListener('pointerdown',function(evento){const boton=evento.target.closest('[data-tool="mover"]');if(!boton)return;const rect=elementos.panelHerramientas.getBoundingClientRect();elementos.panelHerramientas.style.position='fixed';elementos.panelHerramientas.style.left=`${rect.left}px`;elementos.panelHerramientas.style.top=`${rect.top}px`;elementos.panelHerramientas.style.right='auto';arrastreHerramientas={x:evento.clientX-rect.left,y:evento.clientY-rect.top};boton.classList.add('activo');elementos.panelHerramientas.setPointerCapture(evento.pointerId);evento.preventDefault();});
  elementos.panelHerramientas.addEventListener('pointermove',function(evento){if(!arrastreHerramientas)return;elementos.panelHerramientas.style.left=`${Math.max(0,Math.min(innerWidth-elementos.panelHerramientas.offsetWidth,evento.clientX-arrastreHerramientas.x))}px`;elementos.panelHerramientas.style.top=`${Math.max(0,Math.min(innerHeight-elementos.panelHerramientas.offsetHeight,evento.clientY-arrastreHerramientas.y))}px`;});
  elementos.panelHerramientas.addEventListener('pointerup',function(){arrastreHerramientas=null;});

  fetch('datos_mcter.json').then(respuesta => respuesta.json()).then(datos => {
    const nombres = ['María Quispe Flores','Carlos Huamán Rojas','Rosa Torres Mendoza','José Vargas Soto','Ana Paredes Castro','Luis Condori Chávez','Elena Mamani Díaz','Jorge Cáceres Ramos'];
    const estados = { Operativo:'Compensado', Observado:'Pendiente', Inactivo:'Suspendido' };
    registros = datos.registros.map((item, indice) => ({
      ...item,
      tipo: 'Beneficiario MCTER',
      estado: estados[item.estado] || item.estado,
      nombre: item.nombre || nombres[indice % nombres.length],
      dni: item.dni || String(41000000 + indice * 137),
      suministro: item.suministro || `SUM-${String(730000 + indice).padStart(7,'0')}`,
      tarifa: item.tarifa || ['BT5B Residencial','BT5B No residencial','BT5C Rural'][indice % 3],
      montoCompensado: Number(item.montoCompensado ?? (18.5 + (indice % 12) * 2.35).toFixed(2)),
      fechaCompensacion: item.fechaCompensacion || `${String(3 + indice % 25).padStart(2,'0')}/${String(Number(item.periodo.slice(5,7))).padStart(2,'0')}/${item.periodo.slice(0,4)}`,
      observacion: item.observacion || (item.estado === 'Inactivo' ? 'Beneficio suspendido hasta actualizar la validación del suministro.' : item.estado === 'Observado' ? 'Compensación pendiente de validación por la empresa distribuidora.' : 'Beneficiario incluido en el padrón de compensación tarifaria.')
    }));
    llenar(elementos.empresa, unicos(registros, 'empresa'), 'Todas las empresas distribuidoras');
    llenar(elementos.periodo, unicos(registros, 'periodo').reverse(), 'Todos los meses', nombreMes);
    actualizarGeografia();
    iniciarMapa();
    ajustarAlturaTablero();
    posicionarAlternador();
    actualizarMapa();
  }).catch(error => { elementos.contador.textContent = 'No se pudo cargar el padrón MCTER'; console.error(error); });
})();
