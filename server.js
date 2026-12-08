const http = require('http');
const fs = require('fs');
const path = require('path');

function startServer(port = 3100) {
  const raiz = __dirname;
  const archivoAdmin = path.join(raiz, 'modulos', 'admin', 'admin.json');
  const tipos = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml'
  };

  function responderJson(respuesta, estado, contenido) {
    respuesta.writeHead(estado, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    respuesta.end(JSON.stringify(contenido));
  }

  function leerAdmin(callback) {
    fs.readFile(archivoAdmin, 'utf8', (error, contenido) => {
      if (error) return callback(error);
      try {
        callback(null, JSON.parse(contenido));
      } catch (errorJson) {
        callback(errorJson);
      }
    });
  }

  function guardarAdmin(datos, callback) {
    fs.writeFile(archivoAdmin, JSON.stringify(datos, null, 2) + '\n', 'utf8', callback);
  }

  function leerCuerpoJson(solicitud, respuesta, callback) {
    let cuerpo = '';
    solicitud.on('data', fragmento => {
      cuerpo += fragmento;
      if (cuerpo.length > 1024 * 1024) solicitud.destroy();
    });
    solicitud.on('end', () => {
      try {
        callback(JSON.parse(cuerpo || '{}'));
      } catch {
        responderJson(respuesta, 400, { error: 'El contenido JSON no es válido.' });
      }
    });
  }

  return http.createServer((solicitud, respuesta) => {
    const ruta = decodeURIComponent(solicitud.url.split('?')[0]);

    if (ruta === '/api/admin' && solicitud.method === 'GET') {
      leerAdmin((error, datos) => {
        if (error) return responderJson(respuesta, 500, { error: 'No se pudo leer la información administrativa.' });
        responderJson(respuesta, 200, datos);
      });
      return;
    }

    if (ruta === '/api/admin/usuarios' && solicitud.method === 'POST') {
      leerCuerpoJson(solicitud, respuesta, nuevoUsuario => {
        leerAdmin((error, datos) => {
          if (error) return responderJson(respuesta, 500, { error: 'No se pudo leer la información administrativa.' });
          const camposObligatorios = ['nombres', 'apellidos', 'ubicacion', 'departamento', 'provincia', 'distrito', 'correoPersonal', 'correoFise', 'telefono', 'tipoUsuario', 'espacioAsignado', 'unidadEspacio'];
          const incompleto = camposObligatorios.some(campo => !String(nuevoUsuario[campo] || '').trim());
          if (incompleto) return responderJson(respuesta, 400, { error: 'Complete todos los campos obligatorios.' });
          const programas = Array.isArray(nuevoUsuario.programas) ? nuevoUsuario.programas.map(valor => String(valor).trim()).filter(Boolean) : [];
          if (!programas.length) return responderJson(respuesta, 400, { error: 'Seleccione al menos un programa o proyecto.' });
          const correoPersonal = String(nuevoUsuario.correoPersonal).trim().toLowerCase();
          const correoFise = String(nuevoUsuario.correoFise).trim().toLowerCase();
          if (datos.usuarios.some(usuario => String(usuario.correoFise || usuario.correo).toLowerCase() === correoFise)) {
            return responderJson(respuesta, 409, { error: 'Ya existe un usuario con ese correo FISE.' });
          }
          const usuario = {
            id: `USR-${String(Date.now()).slice(-8)}`,
            nombres: String(nuevoUsuario.nombres).trim(),
            apellidos: String(nuevoUsuario.apellidos).trim(),
            direccion: String(nuevoUsuario.ubicacion).trim(),
            ubicacion: String(nuevoUsuario.ubicacion).trim(),
            departamento: String(nuevoUsuario.departamento).trim(),
            provincia: String(nuevoUsuario.provincia).trim(),
            distrito: String(nuevoUsuario.distrito).trim(),
            correo: correoFise,
            correoPersonal,
            correoFise,
            programas,
            tipoUsuario: String(nuevoUsuario.tipoUsuario).trim(),
            espacioAsignado: String(nuevoUsuario.espacioAsignado).trim(),
            unidadEspacio: String(nuevoUsuario.unidadEspacio).trim(),
            telefono: String(nuevoUsuario.telefono).trim(),
            region: String(nuevoUsuario.departamento).trim(),
            perfil: programas.join(', '),
            claveConfigurada: true,
            estado: 'Habilitado',
            creado: new Date().toISOString()
          };
          datos.usuarios.unshift(usuario);
          guardarAdmin(datos, errorGuardado => {
            if (errorGuardado) return responderJson(respuesta, 500, { error: 'No se pudo guardar el usuario.' });
            responderJson(respuesta, 201, usuario);
          });
        });
      });
      return;
    }

    const coincidenciaUsuario = ruta.match(/^\/api\/admin\/usuarios\/([^/]+)$/);
    if (coincidenciaUsuario && solicitud.method === 'PATCH') {
      leerCuerpoJson(solicitud, respuesta, cambios => {
        leerAdmin((error, datos) => {
          if (error) return responderJson(respuesta, 500, { error: 'No se pudo leer la información administrativa.' });
          const usuario = datos.usuarios.find(item => item.id === coincidenciaUsuario[1]);
          if (!usuario) return responderJson(respuesta, 404, { error: 'Usuario no encontrado.' });
          const edicionCompleta = ['nombres', 'apellidos', 'ubicacion', 'departamento', 'provincia', 'distrito', 'correoPersonal', 'correoFise', 'telefono', 'tipoUsuario', 'espacioAsignado', 'unidadEspacio']
            .some(campo => Object.prototype.hasOwnProperty.call(cambios, campo));
          if (edicionCompleta) {
            const camposObligatorios = ['nombres', 'apellidos', 'ubicacion', 'departamento', 'provincia', 'distrito', 'correoPersonal', 'correoFise', 'telefono', 'tipoUsuario', 'espacioAsignado', 'unidadEspacio'];
            const incompleto = camposObligatorios.some(campo => !String(cambios[campo] || '').trim());
            if (incompleto) return responderJson(respuesta, 400, { error: 'Complete todos los campos obligatorios.' });
            const programas = Array.isArray(cambios.programas) ? cambios.programas.map(valor => String(valor).trim()).filter(Boolean) : [];
            if (!programas.length) return responderJson(respuesta, 400, { error: 'Seleccione al menos un programa o proyecto.' });
            const correoPersonal = String(cambios.correoPersonal).trim().toLowerCase();
            const correoFise = String(cambios.correoFise).trim().toLowerCase();
            if (datos.usuarios.some(item => item.id !== usuario.id && String(item.correoFise || item.correo).toLowerCase() === correoFise)) {
              return responderJson(respuesta, 409, { error: 'Ya existe un usuario con ese correo FISE.' });
            }
            Object.assign(usuario, {
              nombres: String(cambios.nombres).trim(),
              apellidos: String(cambios.apellidos).trim(),
              direccion: String(cambios.ubicacion).trim(),
              ubicacion: String(cambios.ubicacion).trim(),
              departamento: String(cambios.departamento).trim(),
              provincia: String(cambios.provincia).trim(),
              distrito: String(cambios.distrito).trim(),
              correo: correoFise,
              correoPersonal,
              correoFise,
              programas,
              tipoUsuario: String(cambios.tipoUsuario).trim(),
              espacioAsignado: String(cambios.espacioAsignado).trim(),
              unidadEspacio: String(cambios.unidadEspacio).trim(),
              telefono: String(cambios.telefono).trim(),
              region: String(cambios.departamento).trim(),
              perfil: programas.join(', ')
            });
          }
          if (cambios.estado && ['Habilitado', 'Deshabilitado'].includes(cambios.estado)) usuario.estado = cambios.estado;
          guardarAdmin(datos, errorGuardado => {
            if (errorGuardado) return responderJson(respuesta, 500, { error: 'No se pudo actualizar el usuario.' });
            responderJson(respuesta, 200, usuario);
          });
        });
      });
      return;
    }

    const archivo = path.resolve(raiz, '.' + (ruta === '/' ? '/index.html' : ruta));
    if (!archivo.startsWith(raiz)) {
      respuesta.writeHead(403).end('Acceso denegado');
      return;
    }
    fs.readFile(archivo, (error, contenido) => {
      if (error) {
        respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        respuesta.end('Archivo no encontrado');
        return;
      }
      respuesta.writeHead(200, { 'Content-Type': tipos[path.extname(archivo).toLowerCase()] || 'application/octet-stream' });
      respuesta.end(contenido);
    });
  }).listen(port, '127.0.0.1', () => console.log(`Proyecto disponible en http://127.0.0.1:${port}`));
}

module.exports = { startServer };

if (require.main === module) {
  startServer(3100);
}
