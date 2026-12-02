//Se está utilizando los camposEtapa
function descripcion() {
    return {
        campos: {ProBepId: 0, RevProId: 0, RevBepId: 0, ProBepNombre: "", RevProNombre: "Versión Base", RevBepNombre: "Pre BEP", RevProOrganizacionId: 0, RevProCampanaId: 0, RevProCompaniaId: 0, RevProClienteId: 0, RevProTipoId: 0, RevProCategoriaId: 0, RevProUbicacion: "", RevProPlantillaId: 0, RevProDescripcion: "", FechaCreacion: obtenerFechaActual(true), FechaActualizacion: obtenerFechaActual(true), PersonalId: personalId, UsuarioId: usuarioId},
        camposGen: {RevProTipoIdAnt: 0, RevProPlantillaIdAnt: 0, AplicaRegistroDefault: true},
        camposDefault: {ProBepId: 0, RevProId: 0, RevBepId: 0, TipoBepId: 0, PlaBepId: 0, UsuarioId: usuarioId, BepNuevo: true, FormaRegistro: "", Fecha: obtenerFechaActual(true)},
        infoBEP: {campanas:[], tipos:[], organizaciones:[]}, categorias: [], plantillas: [], proyectos: [],
        // M-02: empezar desde otro BEP (solo al crear un BEP nuevo)
        esNuevo: ProBepId == 0, proyectoBloqueado: false,   // el proyecto ya elegido no se cambia desde este formulario
        origen: {modo: 'plantilla', lista: [], cargando: false, proId: '', revisiones: [], revId: '', etapaId: '', secciones: {objetivos: true, alcance: true, contactos: true, hitos: true, recursos: true}},
        automatico(){
            this.informacion();
            this.buscarProyectos();
            readOnlyBEP("descripcion");
        },
        informacion(){
            loading("init");
            fetch(baseUrl+'APIBEP/GetInfoBEP?opcion=datos', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.infoBEP = response;
                    ProBepId != 0 ? this.getInfoBep() : loading("end");
                }).catch(function(error) {
                    notifyError(error, "Error cargar información BEP !"); loading("end");
                });
        },
        /** Con proyecto ya elegido el campo queda de solo lectura; un BEP sin proyecto (o de una empresa sin proyectos) sigue editable */
        bloquearProyecto(b) { this.proyectoBloqueado = b; $("#campana").prop('disabled', b); },
        buscarProyectos() {
            $("#campana").select2({
                placeholder: "Seleccionar",
                allowClear: true,
                ajax: {
                    url: baseUrl + 'APIBEP/GetInfoBEP',
                    dataType: 'json',
                    delay: 250,
                    data: function (params) {
                        return {
                            opcion: 'proyectos',
                            buscar: params.term
                        };
                    },
                    processResults: function (data) {
                        let resultados = [];
                        if (data && Array.isArray(data.campanas)) {
                            resultados = data.campanas.map(item => ({
                                id: item.campanaId + '#' + item.companiaId + '#' + item.clienteId,
                                text: item.campanaNombre
                            }));
                        }
                        return {
                            results: resultados
                        };
                    }
                }
            });
            if (ProBepId == 0 && window._proyectoNuevo) {   // el proyecto ya elegido en "Crear"
                const pn = window._proyectoNuevo; window._proyectoNuevo = null;
                $("#campana").append(new Option(pn.nombre, pn.key, true, true)).trigger('change');
                this.bloquearProyecto(true);
            }
        },
        getInfoBep(){
            fetch(baseUrl+'APIBEP/GetInformacionBEP?ProBepId='+ProBepId+'&RevProId='+RevProId+'&RevBepId='+RevBepId, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.campos = response; loading("end");

                    CampanaId = response.RevProCampanaId; 
                    CompaniaId = response.RevProCompaniaId; 
                    ClienteId = response.RevProClienteId;
                    let campana = response.RevProCampanaId + '#' + response.RevProCompaniaId + '#' + response.RevProClienteId;
                    if(campana == "##"){
                        $("#campana").val(null).trigger("change");
                    }else{
                        $('#campana').append('<option value="'+campana+'">'+bepEsc(response.CampanaNombre)+'</option>').val(campana).trigger('change');
                        this.bloquearProyecto(true);
                    }
                    this.camposGen.RevProTipoIdAnt = response.RevProTipoId;
                    this.camposGen.RevProPlantillaIdAnt = response.RevProPlantillaId;

                    this.getCategoriasPlantillas(true);
                    // las opciones de Clase y Plantilla se dibujan despues de cargar la lista y Alpine no vuelve a marcar el valor ya guardado:
                    // se espera a que existan las opciones y se vuelve a fijar el valor (pasando por vacio para que el select se actualice)
                    const cat = parseInt(this.campos.RevProCategoriaId), pla = parseInt(this.campos.RevProPlantillaId);
                    this.campos.RevProCategoriaId = ''; this.campos.RevProPlantillaId = '';
                    this.$nextTick(() => this.$nextTick(() => {
                        this.campos.RevProCategoriaId = cat;
                        this.campos.RevProPlantillaId = pla;
                    }));
                    $("[name='RevProTipoId']").prop("disabled", true);
                    $("[name='RevProCategoriaId']").prop("disabled", true);
                    $("[name='RevProPlantillaId']").prop("disabled", true);
                }).catch(function(error) {
                    notifyError(error, "Error cargar información BEP !"); loading("end");
                });
        },
        cambiarModo(){
            if (this.origen.modo == 'bep') {
                if (this.origen.lista.length == 0) this.cargarOrigenes();
            } else {
                this.campos.RevProTipoId = ''; this.getCategoriasPlantillas();   // vuelve a elegir Tipo y Plantilla a mano
            }
        },
        cargarOrigenes(){
            this.origen.cargando = true;
            fetch(baseUrl+'APIBEP/GetListaBEP?buscar=', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.origen.lista = response.SDTListaBEP || []; this.origen.cargando = false;
                }).catch(function(error) {
                    notifyError(error, "Error cargar la lista de BEP !"); this.origen.cargando = false;
                }.bind(this));
        },
        etapasOrigen(){
            const rev = this.origen.revisiones.find(x => x.id == this.origen.revId);
            return rev ? rev.etapas : [];
        },
        // revision y etapa propuestas: la actual (o la ultima si ninguna esta marcada como actual)
        elegirPorDefectoOrigen(){
            const revs = this.origen.revisiones;
            const rev = revs.find(x => x.actual) || revs[revs.length - 1];
            this.origen.revId = rev ? rev.id : '';
            this.elegirEtapaOrigen();
        },
        elegirEtapaOrigen(){
            const et = this.etapasOrigen();
            const e = et.find(x => x.actual) || et[et.length - 1];
            this.origen.etapaId = e ? e.id : '';
            this.aplicarTipoOrigen();
        },
        elegirRevisionOrigen(){
            this.elegirEtapaOrigen();
        },
        elegirOrigen(){
            this.origen.revisiones = []; this.origen.revId = ''; this.origen.etapaId = '';
            if (!this.origen.proId) return;
            fetch(baseUrl+'APIBEP/GetListaRevisionesBEP?ProBepId='+this.origen.proId+'&ShowFechas=1', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.origen.revisiones = response.SDTListaRevisionesBEP || [];
                    this.elegirPorDefectoOrigen();
                }).catch(function(error) {
                    notifyError(error, "Error cargar las revisiones del BEP !");
                });
        },
        // El Tipo y la Clase del BEP nuevo se toman del BEP de origen (los elementos del alcance dependen del Tipo)
        aplicarTipoOrigen(){
            if (!this.origen.proId || !this.origen.revId || !this.origen.etapaId) return;
            fetch(baseUrl+'APIBEP/GetInformacionBEP?ProBepId='+this.origen.proId+'&RevProId='+this.origen.revId+'&RevBepId='+this.origen.etapaId, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    const clase = parseInt(response.RevProCategoriaId) || 0;
                    this.campos.RevProTipoId = response.RevProTipoId;
                    this.getCategoriasPlantillas();   // vacia Clase y Plantilla y carga las opciones del Tipo
                    this.campos.RevProPlantillaId = 0;
                    this.campos.RevProCategoriaId = '';
                    this.$nextTick(() => this.$nextTick(() => { this.campos.RevProCategoriaId = clase || ''; }));
                }).catch(function(error) {
                    notifyError(error, "Error cargar los datos del BEP de origen !");
                });
        },
        getCategoriasPlantillas(edit = false){
            this.categorias = [];
            this.plantillas = [];
            if (!edit) {
                this.campos.RevProCategoriaId = 0;
                this.campos.RevProPlantillaId = 0;
            }
            if (this.infoBEP.tipos){
                let tipo = this.infoBEP.tipos.filter(item => item.id == this.campos.RevProTipoId);
                if (tipo.length > 0) {
                    this.categorias = tipo[0].categorias;
                    this.plantillas = tipo[0].plantillas;
                }
            }
        },
        async guardarBEP() {
            if (RevBepId == 0) {
                this.camposDefault.BepNuevo = true;
                this.camposGen.AplicaRegistroDefault = true;
            }else{
                this.camposDefault.BepNuevo = false;
                this.camposGen.AplicaRegistroDefault = false;
                if (this.campos.RevProTipoId != this.camposGen.RevProTipoIdAnt) {
                    if(!await confirmar("Seguro deseas cambiar el Tipo?")) return;
                    this.camposGen.AplicaRegistroDefault = true;
                }else if (this.campos.RevProPlantillaId != this.camposGen.RevProPlantillaIdAnt) {
                    if(!await confirmar("Seguro deseas cambiar la Plantilla?")) return;
                    this.camposGen.AplicaRegistroDefault = true;
                }
            }
            delete this.campos.CopiarDesde;
            if (RevBepId == 0 && this.esNuevo && this.origen.modo == 'bep') {
                if (!this.origen.proId || !this.origen.etapaId) {
                    notifyError(null, "Elige el BEP desde el que quieres empezar."); return;
                }
                const secciones = Object.keys(this.origen.secciones).filter(k => this.origen.secciones[k]);
                this.campos.CopiarDesde = {RevBepId: parseInt(this.origen.etapaId), Secciones: secciones};
                this.camposGen.AplicaRegistroDefault = false;   // el servidor copia el contenido (y pone los valores por defecto de lo que no se copia)
            }
            let campana = $("#campana").val().split("#");
            if (campana.length > 0) {
                CampanaId = campana[0]; CompaniaId = campana[1]; ClienteId = campana[2];
                this.campos.RevProCampanaId = CampanaId;
                this.campos.RevProCompaniaId = CompaniaId;
                this.campos.RevProClienteId = ClienteId;
                CampanaNombre = $("#campana option:selected").text();
            }

            loading("init");
            this.campos.FechaActualizacion = obtenerFechaActual(true);
            this.campos.UsuarioId = usuarioId;
            fetch(baseUrl+'APIBEP/PostGuardarBEP', {
                method: 'POST',
                body: JSON.stringify(this.campos),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            })
            .then(async response => {
                if (response.status > 300) {
                    const j = await response.json().catch(() => ({}));
                    const e = new Error(j.mensaje || "Error al guardar BEP");
                    e.delServidor = response.status < 500 && !!j.mensaje;   // si el servidor explico el problema se muestra tal cual
                    throw e;
                }
                return response.json();
            })
            .then((response) => {
                let datosBep = response.mensaje.split("#");
                ProBepId = datosBep[0]; RevProId = datosBep[1]; RevBepId = datosBep[2]; TipoBepId = this.campos.RevProTipoId;
                
                if (this.camposGen.AplicaRegistroDefault == true) {
                    this.guardarDefault();
                }else{
                    notifySuccess("BEP Guardado correctamente"); loading("end");
                    if(this.camposDefault.BepNuevo == true){
                        irA('bep');
                    }
                }
            }).catch(function(error) {
                notifyError(error); loading("end");
            });
        },
        guardarDefault(){
            this.camposDefault.ProBepId = ProBepId;
            this.camposDefault.RevProId = RevProId;
            this.camposDefault.RevBepId = RevBepId;
            this.camposDefault.TipoBepId = TipoBepId;
            this.camposDefault.PlaBepId = this.campos.RevProPlantillaId;
            this.camposDefault.FormaRegistro = "Plantilla";
            if (this.campos.RevProPlantillaId == 0) {
                this.camposDefault.FormaRegistro = "TipoBep";
            }
            this.camposDefault.Fecha = obtenerFechaActual(true);
            fetch(baseUrl+'APIBEP/PostRegistroDefaultBEP', {
                method: 'POST',
                body: JSON.stringify({SDTRegistroDefaultBEP: this.camposDefault}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            })
            .then(response => response.json())
            .then((response) => {
                notifySuccess("BEP Guardado correctamente"); loading("end");
                irA('bep');
            }).catch(function(error) {
                notifyError(error); loading("end");
            });
        }
    }
}

