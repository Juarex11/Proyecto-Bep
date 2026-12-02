'use strict';
/* M-02: un BEP nuevo puede empezar copiando otro BEP (secciones a elegir). Se ejecuta despues de la prueba de humo:
   la etapa 2 del BEP 1 ya tiene objetivos/usos BIM, alcance con LOD y LOI, contactos, matriz RACI, hitos, recursos y comunicacion. */
module.exports = async ({ call, ok, eq, G, P }) => {
  const ORIGEN = 2;
  const TODAS = ['objetivos', 'alcance', 'contactos', 'hitos', 'recursos'];

  // Resumen del contenido de una etapa (sin ids, para poder comparar dos etapas)
  const resumen = async (rev) => {
    const esps = (await G(`GetListaAlcanceBEP?opcion=especialidadesBEP&RevBepId=${rev}`)).SDTListaAlcanceBEP;
    let lod = 0, loi = 0; const lods = [];
    for (const e of esps) {
      const l = (await G(`GetListaAlcanceLOD?EspBepId=${e.id}`)).SDTListaAlcanceLOD;
      lod += l.length;
      l.forEach((x) => { loi += (x.parametrosLOI || []).length; lods.push(Number(x.idLOD) || 0); });
    }
    const matriz = (await G(`GetListaMatrizRACI?RevBepId=${rev}`)).SDTListaMatrizRACI;
    const recs = (await G(`GetListaRecursos?RevBepId=${rev}`)).SDTListaRecursos;
    return {
      esps: esps.map((e) => e.nombre).sort(), lod, loi, lods: lods.sort(),
      usos: (await G(`GetListaObjetivosBEP?opcion=usosBimBEP&RevBepId=${rev}`)).SDTListaObjetivosBEP.length,
      objetivos: (await G(`GetListaObjetivosBEP?opcion=objCliente&RevBepId=${rev}`)).SDTListaObjetivosBEP.length,
      contactos: (await G(`GetListaContactosBEP?opcion=contactoBEP&RevBepId=${rev}`)).SDTListaContactosBEP.length,
      matriz: matriz.length, matrizDetalle: matriz.reduce((a, m) => a + m.detalle.length, 0),
      hitosC: (await G(`GetListaHitos?opcion=hConstruccion&RevBepId=${rev}`)).SDTListaHitos.length,
      hitosE: (await G(`GetListaHitos?opcion=hEntrega&RevBepId=${rev}`)).SDTListaHitos.length,
      recursos: recs.length, archivos: recs.reduce((a, r) => a + r.archivos.length, 0),
      reuniones: (await G(`GetListaEComunicacion?opcion=eReunion&RevBepId=${rev}`)).SDTListaEComunicacion.length,
      canales: (await G(`GetListaEComunicacion?opcion=cComunicacion&RevBepId=${rev}`)).SDTListaEComunicacion.length,
      entorno: (await G(`GetListaEComunicacion?opcion=eComunDatos&RevBepId=${rev}`)).SDTListaEComunicacion.length,
      recInf: (await G(`GetListaRecursosInformaticos?RevBepId=${rev}`)).SDTListaRecursosInformaticos.map((x) => [x.clase, x.tipoInformacion, x.nombre, x.formato, x.version, x.observacion].join('|')),
    };
  };
  const nuevoBEP = async (nombre, CopiarDesde) => {
    const r = await call('POST', '/principal/General/APIBEP/PostGuardarBEP', { ProBepId: 0, RevProId: 0, RevBepId: 0, ProBepNombre: nombre, RevProNombre: 'Versión Base', RevBepNombre: 'Pre BEP',
      RevProTipoId: 1, RevProCategoriaId: 2, UsuarioId: 'USBEP01', ...(CopiarDesde ? { CopiarDesde } : {}) });
    return { status: r.status, json: r.json, ids: r.status === 200 && r.json.mensaje ? String(r.json.mensaje).split('#').map(Number) : [] };
  };

  const o = await resumen(ORIGEN);
  ok(o.lod > 0 && o.loi > 0 && o.usos > 0 && o.contactos > 0 && o.matrizDetalle > 0 && o.hitosC > 0 && o.hitosE > 0 && o.archivos > 0 && o.reuniones > 0 && o.canales > 0 && o.entorno > 0 && o.recInf.length > 0,
    'copiar: la etapa de origen tiene contenido en todas las secciones: ' + JSON.stringify(o));

  // ---- 1) copiar todo
  const a = await nuevoBEP('BEP copia total', { RevBepId: ORIGEN, Secciones: TODAS });
  eq(a.status, 200, 'copiar todo: se guarda');
  const resA = await resumen(a.ids[2]);
  eq(resA, o, 'copiar todo: la etapa nueva queda igual a la de origen (alcance, LOD, LOI, usos, contactos, matriz, hitos, recursos, comunicacion)');
  ok(a.ids[2] !== ORIGEN && a.ids[0] > 2, 'copiar todo: es un BEP distinto');
  eq((await G(`GetListaRevisionesBEP?ProBepId=${a.ids[0]}`)).SDTListaRevisionesBEP.length, 1, 'copiar todo: una sola revision');
  eq((await G(`GetListaRevisionesBEP?ProBepId=${a.ids[0]}`)).SDTListaRevisionesBEP[0].etapas.length, 1, 'copiar todo: una sola etapa');
  eq(await resumen(ORIGEN), o, 'copiar todo: el BEP de origen no se modifica');
  eq((await resumen(a.ids[2])).recInf, o.recInf, 'copiar todo: los recursos informaticos se copian iguales (clase, tipo, nombre, formato, version y observacion)');

  // ---- 2) copiar solo objetivos y usos BIM: el resto queda como un BEP nuevo
  const b = await nuevoBEP('BEP copia parcial', { RevBepId: ORIGEN, Secciones: ['objetivos'] });
  eq(b.status, 200, 'copiar parcial: se guarda');
  const resB = await resumen(b.ids[2]);
  eq(resB.usos, o.usos, 'copiar parcial: copia los usos BIM');
  eq([resB.contactos, resB.hitosC, resB.hitosE, resB.recursos, resB.archivos, resB.reuniones, resB.canales, resB.entorno, resB.recInf.length], [0, 0, 0, 0, 0, 0, 0, 0, 0], 'copiar parcial: no copia contactos, hitos, recursos ni comunicacion');
  ok(resB.matriz > 0 && resB.matrizDetalle === 0, 'copiar parcial: la matriz RACI queda con las actividades por defecto, sin respuestas');
  ok(resB.esps.length > 0 && resB.loi === 0, 'copiar parcial: el alcance queda con las especialidades por defecto del tipo, sin LOI copiado');
  ok(!resB.lods.some((x) => x > 0), 'copiar parcial: el alcance por defecto no trae LOD marcados');

  // ---- 3) copiar solo alcance
  const c = await nuevoBEP('BEP copia alcance', { RevBepId: ORIGEN, Secciones: ['alcance'] });
  const resC = await resumen(c.ids[2]);
  eq([resC.esps, resC.lod, resC.loi, resC.lods], [o.esps, o.lod, o.loi, o.lods], 'copiar alcance: especialidades, elementos, LOD y LOI iguales');
  eq([resC.usos, resC.contactos, resC.hitosC, resC.recursos], [0, 0, 0, 0], 'copiar alcance: lo demas no se copia');

  // ---- 4) sin secciones = BEP nuevo normal (y sin CopiarDesde igual)
  const d = await nuevoBEP('BEP copia vacia', { RevBepId: ORIGEN, Secciones: [] });
  const e = await nuevoBEP('BEP sin copia');
  const resD = await resumen(d.ids[2]);
  eq(resD.usos + resD.contactos + resD.hitosC + resD.hitosE + resD.recursos + resD.reuniones + resD.canales + resD.entorno + resD.recInf.length, 0, 'sin secciones: no se copia nada');
  ok(resD.matriz > 0, 'sin secciones: la matriz RACI trae las actividades por defecto');
  // un BEP sin CopiarDesde no recibe especialidades ni matriz hasta PostRegistroDefaultBEP (comportamiento de siempre)
  const resE = await resumen(e.ids[2]);
  eq([resE.esps.length, resE.matriz], [0, 0], 'sin CopiarDesde: se comporta como siempre (el contenido por defecto lo agrega PostRegistroDefaultBEP)');

  // ---- 5) secciones desconocidas se ignoran; origen inexistente se rechaza sin crear nada
  const f = await nuevoBEP('BEP secciones raras', { RevBepId: ORIGEN, Secciones: ['hitos', 'DROP TABLE', 7] });
  eq(f.status, 200, 'secciones desconocidas: se ignoran');
  eq((await resumen(f.ids[2])).hitosC, o.hitosC, 'secciones desconocidas: las validas si se copian');
  const antes = (await G('GetListaBEP?buscar=')).SDTListaBEP.length;
  const mal = await nuevoBEP('BEP origen falso', { RevBepId: 99999, Secciones: TODAS });
  eq(mal.status, 400, 'origen inexistente: se rechaza');
  ok(/origen/i.test(String(mal.json.mensaje)), 'origen inexistente: el mensaje lo explica');
  eq((await G('GetListaBEP?buscar=')).SDTListaBEP.length, antes, 'origen inexistente: no se crea ningun BEP');
  const itemBEP = (await G('GetListaBEP?buscar=')).SDTListaBEP[0];
  ok(['campanaId', 'companiaId', 'clienteId'].every((k) => typeof itemBEP[k] === 'string'), 'GetListaBEP trae los ids del proyecto (campanaId, companiaId, clienteId)');

  // ---- 6) editar un BEP existente ignora CopiarDesde (solo aplica al crear)
  const gi = await G(`GetInformacionBEP?ProBepId=${a.ids[0]}&RevProId=${a.ids[1]}&RevBepId=${a.ids[2]}`);
  eq((await P('PostGuardarBEP', { ...gi, ProBepNombre: 'BEP copia total editado', UsuarioId: 'USBEP01', CopiarDesde: { RevBepId: ORIGEN, Secciones: TODAS } })).mensaje, `${a.ids[0]}#${a.ids[1]}#${a.ids[2]}`, 'editar: CopiarDesde se ignora');
  eq(await resumen(a.ids[2]), o, 'editar: el contenido no se duplica');

  // ---- 7) Recuperar una revision antigua = crear revision desde ella, sin perder las siguientes
  const rv1 = await P('PostCrearRevision', { SDTCrearRevision: { ProBepId: a.ids[0], RevProIdPadre: a.ids[1], RevProNombre: 'Rev 2', RevProFecha: '2026-11-06 08:00:00', RevProUsuarioId: 'USBEP01', Etapas: [{ RevBepId: a.ids[2], RevBepNombre: 'Pre BEP' }] } });
  const rv2 = await P('PostCrearRevision', { SDTCrearRevision: { ProBepId: a.ids[0], RevProIdPadre: a.ids[1], RevProNombre: 'Recuperada de Versión Base', RevProFecha: '2026-11-07 08:00:00', RevProUsuarioId: 'USBEP01', Etapas: [{ RevBepId: a.ids[2], RevBepNombre: 'Pre BEP' }] } });
  ok(/#\d+/.test(rv1.mensaje) && /#\d+/.test(rv2.mensaje), 'recuperar: se crean las revisiones');
  const revs = (await G(`GetListaRevisionesBEP?ProBepId=${a.ids[0]}`)).SDTListaRevisionesBEP;
  eq(revs.map((r) => r.nombre), ['Versión Base', 'Rev 2', 'Recuperada de Versión Base'], 'recuperar: no se pierde ninguna revision');
  eq(revs.map((r) => r.actual), [false, false, true], 'recuperar: la recuperada pasa a ser la actual');
  eq(await resumen(revs[2].etapas[0].id), o, 'recuperar: la revision recuperada tiene el mismo contenido que la original');
};
