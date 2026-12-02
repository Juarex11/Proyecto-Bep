'use strict';
/* Nombres unicos en los catalogos de Configuracion (por empresa; hijos solo dentro de su padre) */
module.exports = async ({ adm, mk, ok, eq, db }) => {
  const R = (m, u, b) => adm.call(m, '/principal/rest/General/' + u, b);
  const msg = (r) => String((r.json && (r.json.mensaje || r.json.error)) || '');
  const hoy = '2025-01-01 00:00:00';

  // ---- Tipos: igual sin importar mayusculas, tildes ni espacios
  const t1 = await R('POST', 'TipoBEP/0', { TipoBepNombre: 'Edificio Único', TipoBepFecha: hoy, TipoBepEstado: true });
  eq(t1.status, 201, 'unicos: crea un tipo');
  for (const igual of ['edificio unico', '  EDIFICIO   ÚNICO ', 'Edificio Unico']) {
    const d = await R('POST', 'TipoBEP/0', { TipoBepNombre: igual, TipoBepFecha: hoy, TipoBepEstado: true });
    eq(d.status, 409, `unicos: rechaza "${igual}"`);
    ok(/Ya existe un Tipo con ese nombre/.test(msg(d)), 'unicos: mensaje claro en espanol');
  }
  const t2 = await R('POST', 'TipoBEP/0', { TipoBepNombre: 'Infraestructura', TipoBepFecha: hoy, TipoBepEstado: true });
  eq(t2.status, 201, 'unicos: otro tipo con nombre distinto');
  eq((await R('PUT', 'TipoBEP/' + t2.json.TipoBepId, { ...t2.json, TipoBepNombre: 'edificio único' })).status, 409, 'unicos: editar un tipo con nombre ya usado');
  eq((await R('PUT', 'TipoBEP/' + t2.json.TipoBepId, { ...t2.json, TipoBepNombre: 'INFRAESTRUCTURA' })).status, 200, 'unicos: cambiar solo mayusculas de su propio nombre');
  eq((await R('PUT', 'TipoBEP/' + t2.json.TipoBepId, { TipoBepEstado: true })).status, 200, 'unicos: PUT parcial sin nombre');

  // ---- desactivar / reactivar
  eq((await R('PUT', 'TipoBEP/' + t1.json.TipoBepId, { ...t1.json, TipoBepEstado: false })).status, 200, 'unicos: desactivar siempre se permite');
  const reCrear = await R('POST', 'TipoBEP/0', { TipoBepNombre: 'Edificio Unico', TipoBepFecha: hoy, TipoBepEstado: true });
  eq(reCrear.status, 409, 'unicos: no se recrea un nombre desactivado');
  ok(/desactivado/.test(msg(reCrear)), 'unicos: el mensaje explica que esta desactivado');
  eq((await R('PUT', 'TipoBEP/' + t1.json.TipoBepId, { ...t1.json, TipoBepEstado: true })).status, 200, 'unicos: reactivar');

  // ---- hijos: el mismo nombre en padres distintos si, en el mismo padre no
  const e = (padre, nombre) => R('POST', 'Especialidad/0', { TipoBepId: padre, EspNombre: nombre, EspFecha: hoy, EspEstado: true });
  eq((await e(t1.json.TipoBepId, 'Arquitectura')).status, 201, 'unicos: especialidad en el tipo 1');
  eq((await e(t2.json.TipoBepId, 'Arquitectura')).status, 201, 'unicos: misma especialidad en otro tipo es valida');
  const eDup = await e(t1.json.TipoBepId, 'ARQUITECTURA');
  eq(eDup.status, 409, 'unicos: repetida dentro del mismo tipo');
  ok(/dentro de este grupo/.test(msg(eDup)), 'unicos: el mensaje dice que es dentro del grupo');

  // ---- leyenda RACI: tambien la abreviatura
  const raci = (ab, nom) => R('POST', 'LeyendaRACI/0', { LeyRaciAbreviacion: ab, LeyRaciNombre: nom, LeyRaciFecha: hoy, LeyRaciEstado: true });
  eq((await raci('Z', 'Zeta')).status, 201, 'unicos: leyenda RACI nueva');
  const rd = await raci('z', 'Otro nombre');
  eq(rd.status, 409, 'unicos: abreviatura repetida');
  ok(/abreviación/.test(msg(rd)), 'unicos: el mensaje nombra la abreviacion');

  // ---- un duplicado que ya existia se puede editar y desactivar (como los Usos BIM de produccion)
  const [{ EmpresaId }] = await db.query("SELECT EmpresaId FROM Empresa WHERE EmpSlug = 'principal'");
  for (let i = 0; i < 2; i++) await db.exec('INSERT INTO UsoBIM (EmpresaId, UsoBimNombre, UsoBimDescripcion, UsoBimDefault, UsoBimFecha, UsoBimEstado) VALUES (@e, @n, @d, 0, @f, 1)', { e: EmpresaId, n: 'Uso Viejo Repetido', d: 'v' + i, f: new Date() });
  const viejos = (await R('GET', 'UsoBIM')).json.filter((x) => x.UsoBimNombre === 'Uso Viejo Repetido');
  eq(viejos.length, 2, 'unicos: existen dos usos repetidos de antes');
  eq((await R('PUT', 'UsoBIM/' + viejos[0].UsoBimId, { ...viejos[0], UsoBimDescripcion: 'solo cambio la descripcion' })).status, 200, 'unicos: se edita un duplicado viejo sin cambiar el nombre');
  eq((await R('PUT', 'UsoBIM/' + viejos[1].UsoBimId, { ...viejos[1], UsoBimEstado: false })).status, 200, 'unicos: se desactiva el duplicado viejo');
  eq((await R('POST', 'UsoBIM/0', { UsoBimNombre: 'uso viejo repetido', UsoBimFecha: hoy, UsoBimEstado: true })).status, 409, 'unicos: no se crea un tercero');

  // reactivar un duplicado desactivado mientras otro igual esta activo tambien se rechaza
  eq((await R('PUT', 'UsoBIM/' + viejos[1].UsoBimId, { ...viejos[1], UsoBimEstado: true })).status, 409, 'unicos: no se reactiva un duplicado');

  // ---- al editar, Categoria y Elemento devuelven su Especialidad y su Tipo (la pantalla los necesita para llenar los desplegables)
  const esp = (await R('GET', 'Especialidad')).json.find((x) => x.EspNombre === 'Arquitectura' && Number(x.TipoBepId) === Number(t2.json.TipoBepId));
  const cat = await R('POST', 'CategoriaElemento/0', { EspId: esp.EspId, CatEleNombre: 'Acabados', CatEleFecha: hoy, CatEleEstado: true });
  eq(cat.status, 201, 'unicos: categoria nueva');
  const catUno = (await R('GET', 'CategoriaElemento/' + cat.json.CatEleId)).json;
  eq([Number(catUno.EspId), catUno.TipoBepId], [Number(esp.EspId), Number(t2.json.TipoBepId)], 'editar categoria: devuelve su tipo');
  const ele = await R('POST', 'Elemento/0', { CatEleId: cat.json.CatEleId, EleNombre: 'Pisos', EleFecha: hoy, EleEstado: true });
  eq(ele.status, 201, 'unicos: elemento nuevo');
  const eleUno = (await R('GET', 'Elemento/' + ele.json.EleId)).json;
  eq([eleUno.EspId, eleUno.TipoBepId], [Number(esp.EspId), Number(t2.json.TipoBepId)], 'editar elemento: devuelve su especialidad y su tipo');
  eq((await R('PUT', 'Elemento/' + ele.json.EleId, { ...eleUno, EleNombre: 'Pisos y zocalos' })).status, 200, 'editar elemento: guarda aunque llegue con campos de mas');

  // ---- eliminar: solo los inactivos, y nunca si estan en uso
  const act = await R('POST', 'Actividad/0', { ActNombre: 'Actividad de borrar', ActFecha: hoy, ActEstado: true });
  const dAct = await R('DELETE', 'Actividad/' + act.json.ActId);
  eq(dAct.status, 409, 'eliminar: un registro activo no se borra');
  ok(/Primero desact/.test(msg(dAct)), 'eliminar: dice que primero hay que desactivarlo');
  eq((await R('PUT', 'Actividad/' + act.json.ActId, { ...act.json, ActEstado: false })).status, 200, 'eliminar: se desactiva');
  eq((await R('DELETE', 'Actividad/' + act.json.ActId)).status, 200, 'eliminar: el inactivo se borra de verdad');
  eq((await R('GET', 'Actividad/' + act.json.ActId)).status, 404, 'eliminar: ya no existe');
  eq((await R('DELETE', 'Actividad/' + act.json.ActId)).status, 404, 'eliminar: borrar otra vez avisa que no existe');

  // ---- espacios de mas se limpian al guardar
  const lim = await R('POST', 'RolBEP/0', { RolBepNombre: '   Jefe    de   Proyecto ', RolBepFecha: hoy, RolBepEstado: true });
  eq([lim.status, lim.json.RolBepNombre], [201, 'Jefe de Proyecto'], 'unicos: se quitan espacios de mas');

  // ---- Proyectos de la empresa (Campana)
  const camp = (nombre, id = '', extra = {}) => adm.call('POST', '/principal/General/APIConfigBEP/PostCampanaGuardar', { campanaId: id, nombre, estado: true, ...extra });
  eq((await camp('Torre Norte')).json.mensaje, 'Registrado correctamente', 'unicos: proyecto nuevo');
  const cd = await camp(' torre  NORTE ');
  eq(cd.status, 409, 'unicos: proyecto repetido');
  ok(/Ya existe un Proyecto/.test(msg(cd)), 'unicos: mensaje de proyecto repetido');

  // ---- Organizaciones y parametros LOI creados desde el BEP se reutilizan en vez de duplicarse
  const antes = (await R('GET', 'OrganizacionBEP')).json.length;
  const org = await R('POST', 'OrganizacionBEP/0', { OrgBepNombre: 'Constructora Sol', OrgBepTipo: 1, OrgBepFecha: hoy, OrgBepEstado: true });
  eq(org.status, 201, 'unicos: organizacion nueva');
  eq((await R('POST', 'OrganizacionBEP/0', { OrgBepNombre: 'constructora sol', OrgBepTipo: 1, OrgBepFecha: hoy, OrgBepEstado: true })).status, 409, 'unicos: organizacion repetida');
  eq((await R('GET', 'OrganizacionBEP')).json.length, antes + 1, 'unicos: solo se creo una organizacion');

  // ---- otra empresa puede usar los mismos nombres (cada empresa tiene su propio catalogo)
  const otra = await adm.call('POST', '/portal/empresas', { nombre: 'Dup SAC', slug: 'dupsac', adminCorreo: 'dup@dup.com', adminNombre: 'Dup', adminApellido: 'Sac', adminPassword: 'Dup1234567' });
  eq(otra.status, 201, 'unicos: se crea otra empresa');
  const b = mk();
  eq((await b.call('POST', '/auth/login', { correo: 'dup@dup.com', password: 'Dup1234567' }, false)).status, 200, 'unicos: login en la otra empresa');
  await b.call('POST', '/auth/entrar', { slug: 'dupsac' });
  const mismo = await b.call('POST', '/dupsac/rest/General/TipoBEP/0', { TipoBepNombre: 'Edificio Único', TipoBepFecha: hoy, TipoBepEstado: true });
  eq(mismo.status, 201, 'unicos: otra empresa puede tener el mismo nombre');
};
