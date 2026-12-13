import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "../../services/api";
import {
  sanitizeLettersOnly,
  sanitizeDigitsOnly,
  validateTextField,
  validateBoliviaPhone
} from "../../utils/validators";

const DOC_TYPES = [
  "NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA",
  "CI - CÉDULA DE IDENTIDAD"
];

const isCiDoc = (tipo) => String(tipo || "").startsWith("CI");
const sanitizeNitInput = (val) => String(val || "").replace(/[^0-9a-zA-Z-]/g, "").toUpperCase();

function RegisterClie() {
  const navigate = useNavigate();
  const [tipoContacto, setTipoContacto] = useState("Individual");
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [nombre, setNombre] = useState("");
  const [primerApellido, setPrimerApellido] = useState("");
  const [segundoApellido, setSegundoApellido] = useState("");
  const [razonSocial, setRazonSocial] = useState("");
  const [tipoDocumento, setTipoDocumento] = useState(DOC_TYPES[1]);
  const [ciNit, setCiNit] = useState("");
  const [tieneComplemento, setTieneComplemento] = useState(false);
  const [ciComplemento, setCiComplemento] = useState("");
  const [telefono, setTelefono] = useState("");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [confirmContrasena, setConfirmContrasena] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [registeredClientInfo, setRegisteredClientInfo] = useState(null);

  // Cálculo de Seguridad de la Contraseña
  const getPasswordStrength = (pass) => {
    let score = 0;
    if (!pass) return { score: 0, label: "Sin ingresar", color: "bg-zinc-800", percent: 0, textClass: "text-zinc-500" };

    const hasMinLength = pass.length >= 8;
    const hasMixedCase = /[a-z]/.test(pass) && /[A-Z]/.test(pass);
    const hasNumbers = /\d/.test(pass);
    const hasSpecial = /[^A-Za-z0-9]/.test(pass);

    if (hasMinLength) score++;
    if (hasMixedCase) score++;
    if (hasNumbers) score++;
    if (hasSpecial) score++;

    if (pass.length < 6) {
      return { score: 1, label: "Muy débil (mín. 6 car.)", color: "bg-rose-600", percent: 20, textClass: "text-rose-400" };
    }
    if (score === 1) return { score: 1, label: "Débil", color: "bg-rose-500", percent: 35, textClass: "text-rose-400" };
    if (score === 2) return { score: 2, label: "Aceptable", color: "bg-amber-500", percent: 60, textClass: "text-amber-400" };
    if (score === 3) return { score: 3, label: "Fuerte", color: "bg-emerald-500", percent: 85, textClass: "text-emerald-400" };
    return { score: 4, label: "Excelente / Segura", color: "bg-emerald-400", percent: 100, textClass: "text-emerald-400" };
  };

  const strength = getPasswordStrength(contrasena);

  // Validación de requisitos individuales
  const reqs = {
    length: contrasena.length >= 8,
    mixed: /[a-z]/.test(contrasena) && /[A-Z]/.test(contrasena),
    number: /\d/.test(contrasena),
    special: /[^A-Za-z0-9]/.test(contrasena)
  };

  const passwordsMatch = contrasena && confirmContrasena && contrasena === confirmContrasena;

  const sanitizeComplemento = (val) => val.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 2);

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    const esEmpresa = tipoContacto === "Empresa";

    if (esEmpresa) {
      if (nombreEmpresa.trim().length < 3) {
        setErrorMessage("El Nombre de la empresa es obligatorio y debe tener al menos 3 caracteres.");
        return;
      }
    } else {
      if (!nombre.trim() || !primerApellido.trim()) {
        setErrorMessage("Por favor completa tu Nombre y Primer apellido (*).");
        return;
      }
    }

    if (!esEmpresa || nombre.trim()) {
      const nombreErr = validateTextField(nombre, {
        label: "El Nombre",
        required: !esEmpresa,
        minLength: 3,
        lettersOnly: true,
        minLetters: 3
      });
      if (nombreErr) {
        setErrorMessage(nombreErr);
        return;
      }
    }

    if (!esEmpresa || primerApellido.trim()) {
      const primerApErr = validateTextField(primerApellido, {
        label: "El Primer Apellido",
        required: !esEmpresa,
        minLength: 3,
        lettersOnly: true,
        minLetters: 3
      });
      if (primerApErr) {
        setErrorMessage(primerApErr);
        return;
      }
    }

    const segundoApErr = validateTextField(segundoApellido, {
      label: "El Segundo Apellido",
      required: false,
      minLength: 3,
      lettersOnly: true,
      minLetters: 3
    });
    if (segundoApErr) {
      setErrorMessage(segundoApErr);
      return;
    }

    if (razonSocial.trim().length < 3) {
      setErrorMessage("La Razón social para comprobante de venta es obligatoria (mínimo 3 caracteres).");
      return;
    }

    const rawDoc = ciNit.trim();
    if (!rawDoc) {
      setErrorMessage(
        isCiDoc(tipoDocumento)
          ? "El número de CI es obligatorio."
          : "El número de NIT para comprobante es obligatorio."
      );
      return;
    }

    let formattedDoc = "";
    if (isCiDoc(tipoDocumento)) {
      if (!/^[1-9][0-9]{4,9}$/.test(rawDoc)) {
        setErrorMessage("Formato de CI no válido (debe contener solo números entre 5 y 10 dígitos, ej. 8472910).");
        return;
      }
      if (tieneComplemento && !/^[0-9A-Z]{2}$/.test(ciComplemento.trim().toUpperCase())) {
        setErrorMessage("El complemento del CI debe tener exactamente 2 caracteres alfanuméricos (ej. 1A, 2B).");
        return;
      }
      formattedDoc = `${rawDoc}${tieneComplemento && ciComplemento.trim() ? `-${ciComplemento.trim().toUpperCase()}` : ""}`;
    } else {
      if (!/^[0-9]{5,12}(-[0-9A-Z]{1,2})?$/.test(rawDoc.toUpperCase())) {
        setErrorMessage("El NIT debe tener entre 5 y 12 dígitos (ej. 280376027 o 4502616-1S).");
        return;
      }
      formattedDoc = rawDoc.toUpperCase();
    }

    if (!correo.trim() || !contrasena) {
      setErrorMessage("Por favor completa tu correo electrónico y contraseña (*).");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(correo.trim())) {
      setErrorMessage("Formato de correo electrónico no válido (ej. usuario@dominio.com).");
      return;
    }

    const phoneErr = validateBoliviaPhone(telefono, {
      label: "El teléfono / celular",
      required: false
    });
    if (phoneErr) {
      setErrorMessage(phoneErr);
      return;
    }

    if (!contrasena.trim() || contrasena.length < 6) {
      setErrorMessage("La contraseña debe tener un mínimo de 6 caracteres válidos (sin ser solo espacios).");
      return;
    }

    if (contrasena !== confirmContrasena) {
      setErrorMessage("Las contraseñas ingresadas no coinciden.");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        tipoContacto,
        nombreEmpresa: esEmpresa ? nombreEmpresa.trim().toUpperCase() : null,
        nombre: nombre.trim(),
        primerApellido: primerApellido.trim(),
        segundoApellido: segundoApellido.trim() || null,
        razonSocial: razonSocial.trim().toUpperCase(),
        tipoDocumento,
        ciNit: formattedDoc,
        telefono: telefono.trim() || null,
        correo: correo.trim().toLowerCase(),
        contrasena
      };

      const res = await registerUser(payload);
      if (res && res.user) {
        localStorage.setItem("cyc_user_session", JSON.stringify(res.user));
      }

      const displayNombre = esEmpresa
        ? nombreEmpresa.trim().toUpperCase()
        : `${nombre.trim()} ${primerApellido.trim()} ${segundoApellido.trim()}`.trim();

      setRegisteredClientInfo({
        tipoContacto,
        nombreCompleto: displayNombre,
        razonSocial: razonSocial.trim().toUpperCase(),
        correo: correo.trim().toLowerCase(),
        ciNit: formattedDoc
      });
      setShowSuccessModal(true);
    } catch (err) {
      console.error("Error al registrar cliente:", err);
      const msg = err.response?.data?.message || "Error al procesar el registro.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0c0e12] text-zinc-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans selection:bg-amber-500 selection:text-zinc-950">
      {/* Retícula técnica industrial sutil */}
      <div
        className="absolute inset-0 opacity-[0.18] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#3f3f46 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      ></div>
      <div className="absolute top-0 inset-x-0 h-px bg-zinc-800"></div>

      {/* Tarjeta Central de Registro */}
      <div className="w-full max-w-xl bg-[#12151c] border border-zinc-800/90 rounded-2xl p-6 sm:p-9 shadow-2xl shadow-black/60 relative z-10 space-y-6 my-6 animate-modal-in">
        
        {/* Encabezado */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 group focus:outline-none"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center font-black text-lg tracking-tighter shadow-sm transition-transform duration-160 ease-out-expo group-hover:scale-[1.03]">
                C&C
              </div>
              <div className="text-left">
                <span className="block text-xs font-extrabold text-zinc-100 tracking-tight leading-none">
                  FERRETERÍA C&C
                </span>
                <span className="block font-mono text-[10px] text-zinc-400 mt-0.5">
                  CASA Y CONSTRUCCIÓN
                </span>
              </div>
            </Link>
            <span className="font-mono text-[10px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-md">
              REGISTRO DE CLIENTE
            </span>
          </div>

          <div className="pt-2 border-t border-zinc-800/80">
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight [text-wrap:balance]">
              Crear cuenta de cliente
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Regístrate para realizar pedidos en línea, emitir comprobantes de venta con tu NIT/CI y consultar tu historial.
            </p>
          </div>
        </div>

        {/* Mensaje de Error */}
        {errorMessage && (
          <div className="p-3.5 bg-rose-500/10 border border-rose-500/25 rounded-xl text-xs text-rose-300 font-medium flex items-center gap-2.5 animate-fade-in">
            <svg className="w-4 h-4 shrink-0 text-rose-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Formulario */}
        <form onSubmit={handleRegister} className="space-y-4">

          {/* Tipo de Cliente: Individual vs Empresa */}
          <div className="p-3 bg-[#0c0e12] border border-zinc-800/80 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-zinc-400">
              Tipo de cliente <span className="text-amber-400">*</span>
            </span>
            <div className="flex items-center gap-5">
              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer font-semibold select-none">
                <input
                  type="radio"
                  name="TipoContacto"
                  value="Individual"
                  checked={tipoContacto === "Individual"}
                  onChange={() => setTipoContacto("Individual")}
                  className="w-4 h-4 accent-amber-500 bg-[#12151c] border-zinc-700 cursor-pointer"
                />
                <span>Individual</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer font-semibold select-none">
                <input
                  type="radio"
                  name="TipoContacto"
                  value="Empresa"
                  checked={tipoContacto === "Empresa"}
                  onChange={() => {
                    setTipoContacto("Empresa");
                    setTipoDocumento(DOC_TYPES[0]);
                    setTieneComplemento(false);
                    setCiComplemento("");
                  }}
                  className="w-4 h-4 accent-amber-500 bg-[#12151c] border-zinc-700 cursor-pointer"
                />
                <span>Empresa</span>
              </label>
            </div>
          </div>

          {/* Condicional: Nombre de la Empresa (Solo si Tipo == 'Empresa') */}
          {tipoContacto === "Empresa" && (
            <div className="bg-amber-500/5 border border-amber-500/20 p-3.5 rounded-xl space-y-1.5 animate-fade-in">
              <label className="block text-xs font-bold text-amber-400">
                Nombre de la empresa *
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-amber-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={nombreEmpresa}
                  onChange={(e) => setNombreEmpresa(e.target.value)}
                  placeholder="Ej. CONSTRUCTORA SAN MIGUEL S.R.L."
                  className="w-full pl-9 pr-3 py-2.5 bg-[#0c0e12] border border-amber-500/30 rounded-xl text-xs text-zinc-100 font-bold uppercase placeholder:normal-case placeholder:font-normal placeholder-zinc-500 outline-none focus:border-amber-500 transition-colors duration-160 ease-out-expo"
                />
              </div>
            </div>
          )}

          {/* Nombres y Apellidos */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Nombre {tipoContacto === "Individual" && <span className="text-amber-400">*</span>}
              </label>
              <input
                type="text"
                required={tipoContacto === "Individual"}
                minLength={3}
                maxLength={50}
                value={nombre}
                onChange={(e) => setNombre(sanitizeLettersOnly(e.target.value))}
                placeholder="Ej. Juan Carlos"
                className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Primer apellido {tipoContacto === "Individual" && <span className="text-amber-400">*</span>}
              </label>
              <input
                type="text"
                required={tipoContacto === "Individual"}
                minLength={3}
                maxLength={50}
                value={primerApellido}
                onChange={(e) => setPrimerApellido(sanitizeLettersOnly(e.target.value))}
                placeholder="Ej. Pérez"
                className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Segundo apellido</label>
              <input
                type="text"
                minLength={3}
                maxLength={50}
                value={segundoApellido}
                onChange={(e) => setSegundoApellido(sanitizeLettersOnly(e.target.value))}
                placeholder="Ej. Mamani"
                className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
              />
            </div>
          </div>

          {/* SECCIÓN DATOS PARA COMPROBANTE DE VENTA */}
          <div className="p-3.5 bg-[#0c0e12] border border-zinc-800/80 rounded-xl space-y-3">
            <h4 className="font-extrabold text-zinc-200 text-xs flex items-center gap-1.5 uppercase tracking-wide">
              <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Datos para Comprobante de Venta</span>
            </h4>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-300">
                Razón social <span className="text-amber-400">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={150}
                value={razonSocial}
                onChange={(e) => setRazonSocial(e.target.value.toUpperCase())}
                placeholder="Razón social que figurará en el comprobante de venta (Ej. JUAN PÉREZ o CONSTRUCTORA S.R.L.)"
                className="w-full bg-[#12151c] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 font-bold uppercase placeholder:normal-case placeholder:font-normal placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  Tipo de Documento de Identidad <span className="text-amber-400">*</span>
                </label>
                <select
                  required
                  value={tipoDocumento}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setTipoDocumento(nextType);
                    if (isCiDoc(nextType)) {
                      setCiNit((prev) => sanitizeDigitsOnly(prev, 10));
                    } else {
                      setTieneComplemento(false);
                      setCiComplemento("");
                    }
                  }}
                  className="w-full bg-[#12151c] border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-200 font-semibold outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  {isCiDoc(tipoDocumento) ? "Número de CI" : "NIT / CI para Comprobante"}{" "}
                  <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  inputMode={isCiDoc(tipoDocumento) ? "numeric" : "text"}
                  minLength={5}
                  maxLength={isCiDoc(tipoDocumento) ? 10 : 20}
                  value={ciNit}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCiNit(isCiDoc(tipoDocumento) ? sanitizeDigitsOnly(raw, 10) : sanitizeNitInput(raw));
                  }}
                  placeholder={isCiDoc(tipoDocumento) ? "Ej. 14147585" : "Ej. 280376027 o 4502616-1S"}
                  className="w-full bg-[#12151c] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono tabular-nums font-bold text-amber-400 placeholder-zinc-500 placeholder:font-normal outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
                />
              </div>
            </div>

            {isCiDoc(tipoDocumento) && (
              <div className="pt-1 space-y-1.5">
                <label className="flex items-center gap-2 text-xs text-zinc-300 font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={tieneComplemento}
                    onChange={(e) => {
                      setTieneComplemento(e.target.checked);
                      if (!e.target.checked) setCiComplemento("");
                    }}
                    className="rounded border-zinc-700 bg-[#12151c] accent-amber-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Complemento (opcional):</span>
                </label>
                <input
                  type="text"
                  disabled={!tieneComplemento}
                  maxLength={2}
                  value={ciComplemento}
                  onChange={(e) => setCiComplemento(sanitizeComplemento(e.target.value))}
                  placeholder={tieneComplemento ? "Ej. 2B" : "Marque para habilitar (2 caracteres)"}
                  className={`w-full sm:w-56 border rounded-xl px-3 py-2 text-xs font-mono uppercase tabular-nums font-bold outline-none transition-colors duration-160 ${
                    tieneComplemento
                      ? "bg-[#12151c] border-amber-500/50 text-amber-400 focus:border-amber-400"
                      : "bg-zinc-900/50 border-zinc-800/60 text-zinc-600 cursor-not-allowed"
                  }`}
                />
              </div>
            )}
          </div>

          {/* Teléfono y Correo Electrónico */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-5 space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Teléfono / Celular</label>
              <input
                type="tel"
                inputMode="numeric"
                minLength={7}
                maxLength={8}
                value={telefono}
                onChange={(e) => setTelefono(sanitizeDigitsOnly(e.target.value, 8))}
                placeholder="Ej. 70712345"
                className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono tabular-nums text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
              />
            </div>

            <div className="sm:col-span-7 space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Correo electrónico <span className="text-amber-400">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </span>
                <input
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="cliente@ejemplo.com"
                  className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
                />
              </div>
            </div>
          </div>

          {/* Contraseña y Confirmación con Barra de Seguridad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Contraseña */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Contraseña *</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={contrasena}
                  onChange={(e) => setContrasena(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3.5 py-2.5 pr-10 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-500 hover:text-zinc-300 transition-colors duration-160 ease-out-expo"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Confirmar Contraseña */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Confirmar contraseña *</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  value={confirmContrasena}
                  onChange={(e) => setConfirmContrasena(e.target.value)}
                  placeholder="Repite tu contraseña"
                  className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3.5 py-2.5 pr-10 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/80 transition-colors duration-160 ease-out-expo"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-500 hover:text-zinc-300 transition-colors duration-160 ease-out-expo"
                  aria-label={showConfirmPassword ? "Ocultar confirmación" : "Mostrar confirmación"}
                >
                  {showConfirmPassword ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* BARRA INTERACTIVA DE FUERZA DE CONTRASEÑA */}
          {contrasena && (
            <div className="p-3.5 bg-[#0c0e12] border border-zinc-800/90 rounded-xl space-y-2.5 animate-fade-in">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-400 font-semibold">Nivel de seguridad:</span>
                <span className={`font-bold ${strength.textClass}`}>
                  {strength.label}
                </span>
              </div>

              {/* Barra de progreso visual dividida en 4 segmentos */}
              <div className="grid grid-cols-4 gap-1.5 h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                <div className={`h-full transition-colors duration-180 ease-out-expo ${strength.score >= 1 ? strength.color : 'bg-zinc-800'}`}></div>
                <div className={`h-full transition-colors duration-180 ease-out-expo ${strength.score >= 2 ? strength.color : 'bg-zinc-800'}`}></div>
                <div className={`h-full transition-colors duration-180 ease-out-expo ${strength.score >= 3 ? strength.color : 'bg-zinc-800'}`}></div>
                <div className={`h-full transition-colors duration-180 ease-out-expo ${strength.score >= 4 ? strength.color : 'bg-zinc-800'}`}></div>
              </div>

              {/* Checklist de Requisitos de Seguridad */}
              <div className="grid grid-cols-2 gap-2 pt-1 text-[10px]">
                <div className={`flex items-center gap-1.5 transition-colors duration-160 ${reqs.length ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}`}>
                  <span>{reqs.length ? '✓' : '·'}</span>
                  <span>Mínimo 8 caracteres</span>
                </div>
                <div className={`flex items-center gap-1.5 transition-colors duration-160 ${reqs.mixed ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}`}>
                  <span>{reqs.mixed ? '✓' : '·'}</span>
                  <span>Mayúsculas y minúsculas</span>
                </div>
                <div className={`flex items-center gap-1.5 transition-colors duration-160 ${reqs.number ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}`}>
                  <span>{reqs.number ? '✓' : '·'}</span>
                  <span>Al menos un número (0-9)</span>
                </div>
                <div className={`flex items-center gap-1.5 transition-colors duration-160 ${reqs.special ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}`}>
                  <span>{reqs.special ? '✓' : '·'}</span>
                  <span>Símbolo (@, #, $, %, etc.)</span>
                </div>
              </div>

              {/* Estado de coincidencia de contraseñas */}
              {confirmContrasena && (
                <div className="pt-2 border-t border-zinc-800/80 text-[11px] flex items-center gap-1.5">
                  {passwordsMatch ? (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <span>✓</span> Las contraseñas coinciden
                    </span>
                  ) : (
                    <span className="text-rose-400 font-semibold flex items-center gap-1">
                      <span>✕</span> Las contraseñas no coinciden
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Botón Registrar */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-bold rounded-xl transition-colors duration-160 ease-out-expo btn-press text-xs flex items-center justify-center gap-2 mt-4"
          >
            {loading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin"></div>
                <span>Creando cuenta de cliente...</span>
              </>
            ) : (
              <>
                <span>Completar registro</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </>
            )}
          </button>
        </form>

        {/* Enlace a Login */}
        <div className="pt-4 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-400">
          <div>
            ¿Ya tienes una cuenta?{" "}
            <Link
              to="/login"
              className="text-amber-400 hover:text-amber-300 font-semibold ml-1 transition-colors duration-160 ease-out-expo"
            >
              Inicia sesión →
            </Link>
          </div>
          <Link
            to="/"
            className="text-zinc-500 hover:text-zinc-300 font-medium transition-colors duration-160 ease-out-expo"
          >
            ← Volver a la tienda
          </Link>
        </div>
      </div>

      {/* MODAL DE ÉXITO EN EL REGISTRO */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 animate-fade-in">
          <div className="w-full max-w-md bg-[#12151c] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/70 text-center space-y-5 relative animate-modal-in">
            
            {/* Icono de Éxito */}
            <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>

            {/* Títulos */}
            <div className="space-y-1.5">
              <span className="font-mono text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-md inline-block">
                CUENTA CREADA
              </span>
              <h2 className="text-xl font-bold text-zinc-100 tracking-tight [text-wrap:balance]">
                Bienvenido a Ferretería C&C
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Tu perfil de cliente ya está activo y listo para realizar pedidos y cotizaciones.
              </p>
            </div>

            {/* Ficha Resumen de la Cuenta */}
            {registeredClientInfo && (
              <div className="bg-[#0c0e12] border border-zinc-800/90 rounded-xl p-4 text-left space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Tipo:</span>
                  <span className="font-semibold text-amber-400">
                    {registeredClientInfo.tipoContacto}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Cliente:</span>
                  <span className="font-semibold text-zinc-100 truncate max-w-[210px]">
                    {registeredClientInfo.nombreCompleto}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Razón social:</span>
                  <span className="font-semibold text-zinc-200 truncate max-w-[210px]">
                    {registeredClientInfo.razonSocial}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">NIT / CI:</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {registeredClientInfo.ciNit}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Correo:</span>
                  <span className="font-mono text-amber-400 truncate max-w-[210px]">
                    {registeredClientInfo.correo}
                  </span>
                </div>
              </div>
            )}

            {/* Botón de Acción Principal */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl transition-colors duration-160 ease-out-expo btn-press text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continuar al inicio de sesión</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RegisterClie;
