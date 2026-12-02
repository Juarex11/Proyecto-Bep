/* EIR (vista previa): todavia no guarda nada; los requisitos son de ejemplo. El contexto (proyecto) llega en window._eirCtx = {key, nombre}. */
function eir() {
    return {
        ctx: window._eirCtx || {key: '', nombre: ''}, beps: [], cargando: true,
        requisitos: [
            {id: 'R-01', texto: 'Entregar los modelos federados en formato IFC.', tipo: 'Formato'},
            {id: 'R-02', texto: 'Nivel de desarrollo mínimo LOD 300 en estructuras al cierre del diseño.', tipo: 'LOD'},
            {id: 'R-03', texto: 'Trabajar en el entorno común de datos (CDE) que indique el cliente.', tipo: 'Plataforma'},
            {id: 'R-04', texto: 'Reunión de coordinación BIM cada dos semanas.', tipo: 'Coordinación'},
            {id: 'R-05', texto: 'Nombrar los archivos según el estándar del cliente.', tipo: 'Nomenclatura'}
        ],
        automatico(){
            loading("init");
            fetch(baseUrl+'APIBEP/GetListaBEP?buscar=', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.beps = (response.SDTListaBEP || []).filter(b => b.campanaId && [b.campanaId, b.companiaId, b.clienteId].join('#') == this.ctx.key);
                    this.cargando = false; loading("end");
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista BEP !"); loading("end");
                });
        },
        volverAlProyecto(){
            window._proyectoAbierto = this.ctx.key; window._proyectoTab = 'eir';
            irA('home');
        },
        verBep(){
            if (this.beps.length == 1) {   // un solo BEP: se abre directo
                const item = this.beps[0];
                ProBepId = item.id; RevProId = item.idRevision; RevBepId = item.idEtapa;
                RevBepIdBase = item.idEtapa; TipoBepId = item.idTipoBep; CampanaNombre = item.proyecto; edicionBep = true;
                CampanaId = item.campanaId; CompaniaId = item.companiaId; ClienteId = item.clienteId;
                irA('bep');
            } else {   // varios: se elige en la lista BEP del proyecto
                window._proyectoAbierto = this.ctx.key; window._proyectoTab = 'bep';
                irA('home');
            }
        }
    };
}
