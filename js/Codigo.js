// La configuración aporta las medidas de referencia para la simulación.
const configuracionInicial = { nombre: "Tinaco principal", capacidad: 1000, altura: 150 };
let configuracion = { ...configuracionInicial };
let nivelSimulado = 62;
let modoArduino = false;
let lecturaArduino = null;
let ultimaActualizacion = null;
let totalLecturas = 0;
const lecturas = [];

// Solo se aceptan configuraciones dentro de los límites del formulario.
function EsConfiguracionValida(datos) {
    return datos !== null && typeof datos === "object"
        && typeof datos.nombre === "string" && datos.nombre.trim().length > 0 && datos.nombre.length <= 40
        && Number.isInteger(datos.capacidad) && datos.capacidad >= 1 && datos.capacidad <= 100000
        && Number.isFinite(datos.altura) && datos.altura >= 1 && datos.altura <= 1000;
}

// Si el navegador no permite guardar datos, la página sigue funcionando.
try {
    const guardada = JSON.parse(localStorage.getItem("AquaRD-Tinaco"));
    if (EsConfiguracionValida(guardada)) {
        configuracion = guardada;
    }
} catch {
    configuracion = { ...configuracionInicial };
}

function FormatearNumero(numero, decimales) {
    return numero.toLocaleString("es-DO", {
        minimumFractionDigits: decimales ?? 0,
        maximumFractionDigits: decimales ?? 10
    });
}

// Crea el valor y su unidad sin mezclar los estilos con JavaScript.
function MostrarMedida(id, numero, unidad, decimales) {
    const elemento = document.getElementById(id);
    if (numero === null) {
        elemento.textContent = "—";
        return;
    }
    const etiqueta = document.createElement("span");
    etiqueta.textContent = unidad;
    elemento.replaceChildren(FormatearNumero(numero, decimales) + " ", etiqueta);
}

// Hora del equipo y antigüedad de la última lectura recibida.
function ActualizarHora() {
    const ahora = new Date();
    document.getElementById("Hora-Actual").textContent = ahora.toLocaleTimeString("es-DO", {
        hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
    }).toUpperCase();
    document.getElementById("Fecha-Actual").textContent = ahora.toLocaleDateString("es-DO", {
        day: "numeric", month: "long", year: "numeric"
    });
    document.getElementById("Ano-Actual").textContent = ahora.getFullYear();

    if (ultimaActualizacion !== null) {
        const segundos = Math.max(0, Math.floor((ahora - ultimaActualizacion) / 1000));
        document.getElementById("Ultima-Actualizacion").textContent = "Hace " + segundos + " s";
    }
}

function ClasificarNivel(nivel) {
    if (nivel > 50) {
        return "Normal";
    }
    return nivel >= 20 ? "Bajo" : "Critico";
}

function ActualizarNivel(registrar = true) {
    const nivel = modoArduino ? lecturaArduino?.nivel ?? null : nivelSimulado;
    const agua = document.querySelector(".Agua");
    const recipiente = document.querySelector(".Imagen-Tanque");
    const estado = document.getElementById("Estado-Agua");
    const mensaje = document.getElementById("Mensaje-Nivel");
    const porcentaje = document.getElementById("Porcentaje-Agua");
    const textoNivel = nivel === null ? "—" : FormatearNumero(nivel);
    const cambioNivel = porcentaje.textContent !== textoNivel;
    const clase = nivel === null ? "Sin-Datos" : ClasificarNivel(nivel);

    agua.style.height = (nivel ?? 0) + "%";
    agua.classList.toggle("Vacio", nivel === null || nivel === 0);
    if (cambioNivel) {
        porcentaje.textContent = textoNivel;
    }
    document.getElementById("Unidad-Porcentaje").hidden = nivel === null;
    estado.className = "Estado-Agua " + clase;

    if (nivel === null) {
        recipiente.removeAttribute("aria-valuenow");
        recipiente.setAttribute("aria-valuetext", "Sin datos");
        estado.textContent = "Sin datos";
        mensaje.textContent = "Consulta el estado del sensor.";
    } else if (clase === "Normal") {
        estado.textContent = "Nivel normal";
        mensaje.textContent = "Tu tinaco tiene una buena reserva de agua.";
    } else if (clase === "Bajo") {
        estado.textContent = "Nivel bajo";
        mensaje.textContent = "La reserva está entre el 20% y el 50%.";
    } else {
        estado.textContent = "Nivel crítico";
        mensaje.textContent = "Queda poca agua. Revisa el suministro de tu hogar.";
    }

    if (nivel !== null) {
        recipiente.setAttribute("aria-valuenow", nivel);
        recipiente.removeAttribute("aria-valuetext");
    }

    if (modoArduino) {
        const distancia = lecturaArduino?.distancia ?? null;
        MostrarMedida("Capacidad-Actual", lecturaArduino?.volumen ?? null, "mL");
        MostrarMedida("Profundidad-Actual", distancia, "cm");
        MostrarMedida("Distancia-Agua", distancia, "cm");
        MostrarMedida("Espacio-Disponible", nivel === null ? null : 100 - nivel, "%");
        document.getElementById("Profundidad-Tanque").textContent = distancia === null ? "—" : FormatearNumero(distancia) + " cm al agua";
    } else {
        const profundidad = configuracion.altura * nivel / 100;
        const litros = Math.round(configuracion.capacidad * nivel / 100);
        MostrarMedida("Capacidad-Actual", litros, "L");
        MostrarMedida("Profundidad-Actual", profundidad, "cm", 1);
        MostrarMedida("Distancia-Agua", configuracion.altura - profundidad, "cm", 1);
        MostrarMedida("Espacio-Disponible", configuracion.capacidad - litros, "L");
        document.getElementById("Porcentaje-Libre").textContent = (100 - nivel) + "% de capacidad libre";
        document.getElementById("Profundidad-Tanque").textContent = FormatearNumero(profundidad, 1) + " cm de profundidad";
    }

    if (registrar && nivel !== null) {
        ultimaActualizacion = new Date();
        document.getElementById("Hora-Lectura").textContent = ultimaActualizacion.toLocaleTimeString("es-DO");
        RegistrarLectura(nivel);
        if (cambioNivel || !modoArduino) {
            porcentaje.classList.remove("Lectura-Nueva");
            // Reinicia la animación cuando cambia el nivel de agua.
            void porcentaje.offsetWidth;
            porcentaje.classList.add("Lectura-Nueva");
        }
    }
    ActualizarHora();
}

function ActualizarFicha() {
    document.getElementById("Capacidad-Total").textContent = FormatearNumero(configuracion.capacidad) + " L";
    document.getElementById("Altura-Tinaco").textContent = FormatearNumero(configuracion.altura, 1) + " cm";
    document.querySelectorAll(".Nombre-Tinaco").forEach(function(elemento) {
        elemento.textContent = configuracion.nombre;
    });
    if (!modoArduino) {
        document.getElementById("Resumen-Capacidad").textContent = "de " + FormatearNumero(configuracion.capacidad) + " L de capacidad";
    }
}

// El historial conserva como máximo treinta muestras de la fuente activa.
function RegistrarLectura(nivel) {
    totalLecturas++;
    lecturas.push({ nivel: nivel, hora: new Date() });
    if (lecturas.length > 30) {
        lecturas.shift();
    }
    DibujarHistorial();
}

// Gráfica SVG sencilla, sin librerías ni dependencias externas.
function DibujarHistorial() {
    const puntos = lecturas.map(function(lectura, indice) {
        const x = lecturas.length === 1 ? 716 : 4 + indice * 712 / (lecturas.length - 1);
        const y = 170 - lectura.nivel * 1.6;
        return { x: x, y: y };
    });
    const linea = puntos.map(function(punto, indice) {
        return (indice === 0 ? "M" : "L") + punto.x + " " + punto.y;
    }).join(" ");
    const primero = puntos[0];
    const ultimo = puntos[puntos.length - 1];
    const punto = document.getElementById("Punto-Grafica");
    document.getElementById("Linea-Grafica").setAttribute("d", linea);
    document.getElementById("Area-Grafica").setAttribute("d", ultimo ? linea + " L" + ultimo.x + " 170 L" + primero.x + " 170 Z" : "");
    punto.setAttribute("visibility", ultimo ? "visible" : "hidden");
    if (ultimo) {
        punto.setAttribute("cx", ultimo.x);
        punto.setAttribute("cy", ultimo.y);
    }
    document.getElementById("Inicio-Historial").textContent = lecturas[0]?.hora.toLocaleTimeString("es-DO") ?? "—";
    document.getElementById("Total-Lecturas").textContent = totalLecturas + (totalLecturas === 1 ? " lectura" : " lecturas") + " · esta sesión";
    const fuente = modoArduino ? "del Arduino" : "simuladas";
    document.getElementById("Grafica").setAttribute("aria-label", ultimo ? "Últimas " + lecturas.length + " lecturas " + fuente + "." : "Historial sin lecturas");

    let tendencia = "Sin lecturas";
    if (lecturas.length === 1) {
        tendencia = "Primera lectura";
    } else if (lecturas.length > 1) {
        const cambio = lecturas[lecturas.length - 1].nivel - lecturas[lecturas.length - 2].nivel;
        tendencia = cambio > 0 ? "Subiendo" : cambio < 0 ? "Bajando" : "Estable";
    }
    document.getElementById("Tendencia").textContent = tendencia;
}

function SimularLectura() {
    if (modoArduino) {
        return;
    }
    const cambio = Math.floor(Math.random() * 3) - 1;
    nivelSimulado = Math.max(0, Math.min(100, nivelSimulado + cambio));
    ActualizarNivel();
}

// La actualización manual solo se ofrece durante la simulación.
document.getElementById("Actualizar-Lectura").addEventListener("click", function() {
    const boton = this;
    boton.disabled = true;
    boton.classList.add("Actualizando");
    SimularLectura();
    document.getElementById("Anuncio-Lectura").textContent = "Lectura simulada actualizada: " + nivelSimulado + "% de agua.";
    setTimeout(function() {
        boton.classList.remove("Actualizando");
        boton.disabled = false;
    }, 650);
});

// La sesión de Arduino empieza con su propio historial de muestras.
function ActivarArduino() {
    if (modoArduino) {
        return;
    }
    modoArduino = true;
    clearInterval(intervaloSimulacion);
    document.getElementById("Actualizar-Lectura").hidden = true;
    document.getElementById("Modo-Lectura").textContent = "Arduino USB";
    document.getElementById("Origen-Lectura").textContent = "Lecturas por USB";
    document.getElementById("Resumen-Capacidad").textContent = "Estimación del Arduino";
    document.getElementById("Titulo-Profundidad").textContent = "Distancia al agua";
    document.getElementById("Resumen-Profundidad").textContent = "Desde el sensor";
    document.getElementById("Porcentaje-Libre").textContent = "Según el nivel estabilizado";
    document.getElementById("Tipo-Medicion").textContent = "Ultrasónica por USB";

    lecturas.length = 0;
    totalLecturas = 0;
    ultimaActualizacion = null;
    document.getElementById("Ultima-Actualizacion").textContent = "—";
    document.getElementById("Hora-Lectura").textContent = "—";
    DibujarHistorial();
    ActualizarNivel(false);
}

const botonArduino = document.getElementById("Conectar-Arduino");
const estadoSensor = document.getElementById("Estado-Sensor");
const formatoLectura = /^Distancia:\s*(\d+(?:\.\d+)?)\s*cm\s*\|\s*Nivel:\s*(\d+(?:\.\d+)?)\s*%\s*\|\s*Agua aprox:\s*(\d+(?:\.\d+)?)\s*mL$/;
const cantidadMuestrasNivel = 5;
const cambioMinimoNivel = 5;
const muestrasNivel = [];
let lectorArduino = null;
let cerrandoArduino = false;

function MostrarEstadoSensor(mensaje) {
    if (estadoSensor.textContent !== mensaje) {
        estadoSensor.textContent = mensaje;
    }
}

function EstabilizarNivel(nivel) {
    muestrasNivel.push(nivel);
    if (muestrasNivel.length < cantidadMuestrasNivel) {
        return null;
    }

    const ordenadas = muestrasNivel.slice().sort((a, b) => a - b);
    muestrasNivel.shift();
    const mediana = ordenadas[Math.floor(cantidadMuestrasNivel / 2)];
    const nivelAnterior = lecturaArduino?.nivel;
    if (nivelAnterior === undefined || Math.abs(mediana - nivelAnterior) >= cambioMinimoNivel) {
        return mediana;
    }

    // Una ventana completa confirma los cruces cercanos a los límites.
    const minimo = ordenadas[0];
    const maximo = ordenadas[cantidadMuestrasNivel - 1];
    const claseMinima = ClasificarNivel(minimo);
    const cambioDeEstado = claseMinima === ClasificarNivel(maximo) && claseMinima !== ClasificarNivel(nivelAnterior);
    const cambioDeExtremo = maximo === 0 || minimo === 100
        || (nivelAnterior === 0 && minimo > 0) || (nivelAnterior === 100 && maximo < 100);
    return cambioDeEstado || cambioDeExtremo ? mediana : nivelAnterior;
}

function ProcesarLineaArduino(linea) {
    const texto = linea.trim();
    if (texto === "Sin lectura del sensor") {
        muestrasNivel.length = 0;
        if (lecturaArduino !== null) {
            lecturaArduino = null;
            ActualizarNivel(false);
        }
        MostrarEstadoSensor(texto);
        return;
    }

    const campos = formatoLectura.exec(texto);
    if (!campos) {
        return;
    }

    const [distancia, nivel, volumen] = campos.slice(1).map(Number);
    if (!Number.isFinite(distancia) || nivel > 100 || !Number.isFinite(volumen)) {
        return;
    }
    const nivelEstable = EstabilizarNivel(nivel);
    if (nivelEstable === null) {
        MostrarEstadoSensor("Estabilizando nivel…");
        return;
    }

    lecturaArduino = { distancia, nivel: nivelEstable, volumen };
    ActualizarNivel();
    MostrarEstadoSensor("Recibiendo lecturas");
}

async function LeerArduino(puerto) {
    while (!cerrandoArduino && puerto.readable) {
        const flujo = puerto.readable;
        const lector = flujo.getReader();
        lectorArduino = lector;
        const decodificador = new TextDecoder();
        let pendiente = "";

        try {
            while (!cerrandoArduino) {
                const { value, done } = await lector.read();
                if (done || cerrandoArduino) {
                    return;
                }
                pendiente += decodificador.decode(value, { stream: true });
                const lineas = pendiente.split("\n");
                pendiente = lineas.pop();
                lineas.forEach(ProcesarLineaArduino);
            }
        } catch (error) {
            // Web Serial crea otro flujo cuando el error de lectura es recuperable.
            if (!puerto.readable || puerto.readable === flujo) {
                throw error;
            }
        } finally {
            lector.releaseLock();
            lectorArduino = null;
        }
    }
}

if (!window.isSecureContext) {
    botonArduino.disabled = true;
    MostrarEstadoSensor("Conecta por USB desde localhost o HTTPS en el equipo del Arduino.");
} else if (!("serial" in navigator)) {
    botonArduino.disabled = true;
    MostrarEstadoSensor("La conexión USB requiere un navegador de escritorio compatible con Web Serial.");
}

botonArduino.addEventListener("click", async function() {
    botonArduino.disabled = true;
    if (lectorArduino !== null) {
        cerrandoArduino = true;
        MostrarEstadoSensor("Desconectando Arduino…");
        await lectorArduino.cancel().catch(function() {
            // El flujo también puede finalizar si se retira el cable.
        });
        return;
    }

    let puerto;
    try {
        MostrarEstadoSensor("Selecciona el puerto del Arduino…");
        puerto = await navigator.serial.requestPort();
        await puerto.open({ baudRate: 9600 });
    } catch (error) {
        let mensaje = "No se pudo abrir el puerto. Revisa la conexión y cierra el Monitor Serie.";
        if (error.name === "NotFoundError") {
            mensaje = "Selección de puerto cancelada.";
        } else if (error.name === "SecurityError") {
            mensaje = "El navegador bloqueó el acceso al puerto.";
        }
        MostrarEstadoSensor(mensaje);
        botonArduino.disabled = false;
        return;
    }

    let mensajeFinal = "Arduino desconectado";
    try {
        ActivarArduino();
        MostrarEstadoSensor("Esperando lectura del Arduino…");
        botonArduino.textContent = "Desconectar Arduino";
        botonArduino.disabled = false;
        await LeerArduino(puerto);
    } catch {
        if (!cerrandoArduino && puerto.connected !== false) {
            mensajeFinal = "Se interrumpió la lectura del Arduino.";
        }
    } finally {
        botonArduino.disabled = true;
        await puerto.close().catch(function() {
            // Si se retiró el cable, es posible que el puerto ya esté cerrado.
        });
        cerrandoArduino = false;
        muestrasNivel.length = 0;
        lecturaArduino = null;
        ActualizarNivel(false);
        MostrarEstadoSensor(mensajeFinal);
        botonArduino.textContent = "Conectar Arduino";
        botonArduino.disabled = false;
    }
});

// Ventana de configuración del tinaco.
const dialogo = document.getElementById("Configuracion");
document.getElementById("Abrir-Configuracion").addEventListener("click", function() {
    document.getElementById("Nombre-Configuracion").value = configuracion.nombre;
    document.getElementById("Capacidad-Configuracion").value = configuracion.capacidad;
    document.getElementById("Altura-Configuracion").value = configuracion.altura;
    document.getElementById("Mensaje-Configuracion").textContent = "";
    dialogo.showModal();
});
document.getElementById("Cerrar-Configuracion").addEventListener("click", function() {
    dialogo.close();
});
document.getElementById("Formulario-Tinaco").addEventListener("submit", function(evento) {
    evento.preventDefault();
    const nuevaConfiguracion = {
        nombre: document.getElementById("Nombre-Configuracion").value.trim(),
        capacidad: Number(document.getElementById("Capacidad-Configuracion").value),
        altura: Number(document.getElementById("Altura-Configuracion").value)
    };
    if (!EsConfiguracionValida(nuevaConfiguracion)) {
        document.getElementById("Mensaje-Configuracion").textContent = "Escribe un nombre y valores dentro de los límites indicados.";
        return;
    }
    configuracion = nuevaConfiguracion;
    ActualizarFicha();
    if (!modoArduino) {
        ActualizarNivel(false);
    }
    try {
        localStorage.setItem("AquaRD-Tinaco", JSON.stringify(configuracion));
        dialogo.close();
    } catch {
        document.getElementById("Mensaje-Configuracion").textContent = "Configuración aplicada. El navegador no permite guardarla para la próxima visita.";
    }
});

// Resalta el enlace de la sección elegida sin añadir pantallas vacías.
function ActualizarNavegacion() {
    const seccion = location.hash || "#resumen";
    document.querySelectorAll("nav a").forEach(function(enlace) {
        if (enlace.getAttribute("href") === seccion) {
            enlace.setAttribute("aria-current", "location");
        } else {
            enlace.removeAttribute("aria-current");
        }
    });
}
window.addEventListener("hashchange", ActualizarNavegacion);

ActualizarNavegacion();
ActualizarFicha();
ActualizarNivel();
setInterval(ActualizarHora, 1000);
const intervaloSimulacion = setInterval(SimularLectura, 3000);
