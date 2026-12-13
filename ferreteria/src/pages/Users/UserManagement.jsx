import React, { useState, useEffect } from "react";
import Sidebar from "../../components/sidebar/sidebar";
import Topbar from "../../components/topbar/topbar";
import { useSidebar } from "../../context/SidebarContext";
import {
  getEmployees,
  createEmployee,
  updateEmployee,
  toggleEmployeeStatus,
  resetEmployeePassword,
  deleteEmployee
} from "../../services/api";

function UserManagement() {
  const { isCollapsed } = useSidebar();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filtros y Búsqueda
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modales
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  // Modal de Confirmación de Estado (Activar / Suspender)
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [targetEmployee, setTargetEmployee] = useState(null);
  const [statusActionLoading, setStatusActionLoading] = useState(false);

  // Modal de Confirmación de Eliminación de Operador
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Estado del formulario de creación
  const [formData, setFormData] = useState({
    nombre: "",
    primerApellido: "",
    segundoApellido: "",
    ciNit: "",
    tieneComplemento: false,
    ciComplemento: "",
    telefono: "",
    direccion: "",
    rol: "Vendedor",
    correo: ""
  });

  // Estado del formulario de edición
  const [editFormData, setEditFormData] = useState({
    nombre: "",
    primerApellido: "",
    segundoApellido: "",
    ciNit: "",
    tieneComplemento: false,
    ciComplemento: "",
    telefono: "",
    direccion: "",
    rol: "Vendedor",
    correo: ""
  });

  // Estado de cambio de contraseña
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Toast flotante
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3500);
  };

  // Cargar Empleados
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getEmployees();
      setEmployees(data || []);
    } catch (err) {
      console.error("Error al cargar empleados:", err);
      setError("No se pudieron cargar los empleados.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  // Sanitizadores en tiempo real para bloquear caracteres inválidos al escribir
  const sanitizeTextOnly = (val) => val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, "");
  const sanitizeDigitsOnly = (val, maxLen = 10) => val.replace(/\D/g, "").slice(0, maxLen);
  const sanitizeComplemento = (val) => val.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 2);

  // Armar cadena completa de CI para guardar en BD (ej. "14147585-2B")
  const buildCiForDb = (data) => {
    const baseNum = (data.ciNit || "").trim();
    if (!baseNum) return "";
    const comp = data.tieneComplemento && (data.ciComplemento || "").trim()
      ? `-${data.ciComplemento.trim().toUpperCase()}`
      : "";
    return `${baseNum}${comp}`.trim();
  };

  // Separar cadena de CI guardada en BD al abrir modal de edición
  const parseCiFromDb = (rawCi) => {
    const raw = (rawCi || "").trim().toUpperCase();
    if (!raw) {
      return { ciNit: "", tieneComplemento: false, ciComplemento: "" };
    }
    const mainPart = raw.split(/\s+/)[0] || "";
    const [numPart, compPart] = mainPart.split("-");
    const cleanNum = (numPart || "").replace(/\D/g, "").slice(0, 10);
    const cleanComp = (compPart || "").replace(/[^0-9A-Z]/g, "").slice(0, 2);

    return {
      ciNit: cleanNum,
      tieneComplemento: Boolean(cleanComp),
      ciComplemento: cleanComp
    };
  };

  // Validador compartido para Crear y Editar Operador
  const validateEmployeeFields = (data) => {
    const lettersRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
    const nombreClean = (data.nombre || "").trim();
    const primerApClean = (data.primerApellido || "").trim();
    const segundoApClean = (data.segundoApellido || "").trim();
    const ciClean = (data.ciNit || "").trim();
    const compClean = (data.ciComplemento || "").trim().toUpperCase();
    const telClean = (data.telefono || "").trim();
    const dirClean = (data.direccion || "").trim();
    const correoClean = (data.correo || "").trim();

    if (!nombreClean || !primerApClean || !correoClean || !data.rol) {
      return "Por favor completa todos los campos obligatorios (*).";
    }

    if (nombreClean.length < 3 || !lettersRegex.test(nombreClean)) {
      return "El Nombre debe tener al menos 3 letras y no puede contener números ni símbolos.";
    }

    if (primerApClean.length < 3 || !lettersRegex.test(primerApClean)) {
      return "El Primer Apellido debe tener al menos 3 letras y no puede contener números ni símbolos.";
    }

    if (segundoApClean && (segundoApClean.length < 3 || !lettersRegex.test(segundoApClean))) {
      return "El Segundo Apellido debe tener al menos 3 letras y no puede contener números ni símbolos.";
    }

    if (ciClean) {
      if (!/^[1-9][0-9]{4,9}$/.test(ciClean)) {
        return "El número de CI debe contener únicamente números (entre 5 y 10 dígitos, sin letras ni iniciar en 0).";
      }
      if (data.tieneComplemento) {
        if (!/^[0-9A-Z]{2}$/.test(compClean)) {
          return "El complemento del CI debe tener exactamente 2 caracteres alfanuméricos (ej. 2B).";
        }
      }
    } else if (data.tieneComplemento) {
      return "Ingresa primero el número de CI antes de agregar un complemento.";
    }

    if (telClean) {
      if (!/^[23467][0-9]{6,7}$/.test(telClean)) {
        return "El Teléfono debe contener solo números (7 u 8 dígitos válidos en Bolivia, ej. 72271495).";
      }
    }

    if (dirClean) {
      if (dirClean.length < 3 || !/[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]{3,}/.test(dirClean)) {
        return "La Dirección Domiciliaria debe tener al menos 3 letras válidas (no puede ser solo números).";
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(correoClean)) {
      return "Por favor ingresa un correo electrónico válido (ej. usuario@dominio.com).";
    }

    return null;
  };

  // Manejar Registro de Nuevo Empleado con Invitación Automática
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setModalError("");

    const validationError = validateEmployeeFields(formData);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    try {
      setModalLoading(true);
      const res = await createEmployee({
        ...formData,
        nombre: formData.nombre.trim(),
        primerApellido: formData.primerApellido.trim(),
        segundoApellido: formData.segundoApellido.trim(),
        ciNit: buildCiForDb(formData),
        telefono: formData.telefono.trim(),
        direccion: formData.direccion.trim(),
        correo: formData.correo.trim()
      });
      showToast(res.message || "Operador registrado. Se envió el correo de activación con sus credenciales.");
      setIsCreateModalOpen(false);
      setFormData({
        nombre: "",
        primerApellido: "",
        segundoApellido: "",
        ciNit: "",
        tieneComplemento: false,
        ciComplemento: "",
        telefono: "",
        direccion: "",
        rol: "Vendedor",
        correo: ""
      });
      fetchEmployees();
    } catch (err) {
      console.error("Error al registrar operador:", err);
      setModalError(err.response?.data?.message || "Error al crear empleado.");
    } finally {
      setModalLoading(false);
    }
  };

  // Abrir Modal de Edición
  const handleOpenEdit = (emp) => {
    setSelectedEmployee(emp);
    const parsedCi = parseCiFromDb(emp.Persona?.CI_NIT);
    setEditFormData({
      nombre: emp.Persona?.Nombre || "",
      primerApellido: emp.Persona?.PrimerApellido || "",
      segundoApellido: emp.Persona?.SegundoApellido || "",
      ciNit: parsedCi.ciNit,
      tieneComplemento: parsedCi.tieneComplemento,
      ciComplemento: parsedCi.ciComplemento,
      telefono: emp.Persona?.Telefono || "",
      direccion: emp.Direccion || "",
      rol: emp.CuentaUsuario?.Rol || "Vendedor",
      correo: emp.CuentaUsuario?.Correo || ""
    });
    setModalError("");
    setIsEditModalOpen(true);
  };

  // Guardar Edición
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) return;

    const validationError = validateEmployeeFields(editFormData);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    try {
      setModalLoading(true);
      setModalError("");
      await updateEmployee(selectedEmployee.EmpleadoID, {
        ...editFormData,
        nombre: editFormData.nombre.trim(),
        primerApellido: editFormData.primerApellido.trim(),
        segundoApellido: editFormData.segundoApellido.trim(),
        ciNit: buildCiForDb(editFormData),
        telefono: editFormData.telefono.trim(),
        direccion: editFormData.direccion.trim(),
        correo: editFormData.correo.trim()
      });
      showToast("Datos de empleado actualizados.");
      setIsEditModalOpen(false);
      fetchEmployees();
    } catch (err) {
      console.error("Error al editar:", err);
      setModalError(err.response?.data?.message || "Error al actualizar empleado.");
    } finally {
      setModalLoading(false);
    }
  };

  // Abrir Modal de Confirmación para Activar / Suspender Operador
  const handleOpenStatusModal = (emp) => {
    setTargetEmployee(emp);
    setIsStatusModalOpen(true);
  };

  // Confirmar y Ejecutar Cambio de Estado
  const handleConfirmStatusToggle = async () => {
    if (!targetEmployee) return;

    try {
      setStatusActionLoading(true);
      const res = await toggleEmployeeStatus(targetEmployee.EmpleadoID);
      const actionText = targetEmployee.estado ? "suspendido" : "activado";
      showToast(res.message || `Acceso ${actionText} exitosamente.`, "success");
      setIsStatusModalOpen(false);
      setTargetEmployee(null);
      fetchEmployees();
    } catch (err) {
      console.error("Error al cambiar estado:", err);
      showToast(err.response?.data?.message || "No se pudo cambiar el estado del operador.", "error");
    } finally {
      setStatusActionLoading(false);
    }
  };

  // Abrir Modal de Confirmación de Eliminación
  const handleOpenDeleteModal = (emp) => {
    setEmployeeToDelete(emp);
    setIsDeleteModalOpen(true);
  };

  // Confirmar y Ejecutar Eliminación Permanente
  const handleConfirmDelete = async () => {
    if (!employeeToDelete) return;
    try {
      setDeleteLoading(true);
      const res = await deleteEmployee(employeeToDelete.EmpleadoID);
      showToast(res.message || "Operador eliminado del sistema exitosamente.", "success");
      setIsDeleteModalOpen(false);
      setEmployeeToDelete(null);
      fetchEmployees();
    } catch (err) {
      console.error("Error al eliminar operador:", err);
      showToast(err.response?.data?.message || "No se pudo eliminar el operador.", "error");
    } finally {
      setDeleteLoading(false);
    }
  };

  // Abrir Modal de Cambio de Contraseña
  const handleOpenPasswordModal = (emp) => {
    setSelectedEmployee(emp);
    setNewPassword("");
    setConfirmNewPassword("");
    setModalError("");
    setIsPasswordModalOpen(true);
  };

  // Guardar Nueva Contraseña
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setModalError("");

    if (!newPassword || newPassword.length < 6) {
      setModalError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setModalError("Las contraseñas no coinciden.");
      return;
    }

    try {
      setModalLoading(true);
      await resetEmployeePassword(selectedEmployee.EmpleadoID, newPassword);
      showToast("Contraseña actualizada exitosamente.");
      setIsPasswordModalOpen(false);
    } catch (err) {
      console.error("Error al restablecer contraseña:", err);
      setModalError(err.response?.data?.message || "Error al actualizar la contraseña.");
    } finally {
      setModalLoading(false);
    }
  };

  // Usuario actualmente en sesión
  const [currentUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('cyc_user_session') || localStorage.getItem('cyc_client_session');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  // Filtrado de Empleados (Excluye al Administrador actual para evitar auto-bloqueos)
  const currentEmail = (currentUser?.Correo || "").toLowerCase();

  const filteredEmployees = employees
    .filter((emp) => {
      const empEmail = (emp.CuentaUsuario?.Correo || "").toLowerCase();
      // Ocultar al usuario en sesión de la lista de operadores subordinados
      if (currentEmail && empEmail === currentEmail) {
        return false;
      }
      return true;
    })
    .filter((emp) => {
      const fullName = `${emp.Persona?.Nombre || ""} ${emp.Persona?.PrimerApellido || ""} ${emp.Persona?.SegundoApellido || ""}`.toLowerCase();
      const email = (emp.CuentaUsuario?.Correo || "").toLowerCase();
      const ci = (emp.Persona?.CI_NIT || "").toLowerCase();
      const q = searchQuery.toLowerCase();

      const matchesSearch = fullName.includes(q) || email.includes(q) || ci.includes(q);
      const matchesRole = roleFilter === "ALL" || emp.CuentaUsuario?.Rol === roleFilter;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && emp.estado) ||
        (statusFilter === "INACTIVE" && !emp.estado);

      return matchesSearch && matchesRole && matchesStatus;
    });

  // Métricas rápidas
  const totalEmployees = employees.length;
  const adminCount = employees.filter(e => e.CuentaUsuario?.Rol === "Administrador").length;
  const salesCount = employees.filter(e => e.CuentaUsuario?.Rol === "Vendedor" || e.CuentaUsuario?.Rol === "Cajero").length;
  const activeCount = employees.filter(e => e.estado).length;

  // Renderizador de Badge de Rol (Limpio y Profesional)
  const renderRoleBadge = (rol) => {
    switch (rol) {
      case "Administrador":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 border border-amber-500/25 text-amber-400 rounded-lg text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
            Administrador
          </span>
        );
      case "Vendedor":
      case "Cajero":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-zinc-800 border border-zinc-700 text-zinc-200 rounded-lg text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-400"></span>
            Vendedor / Cajero
          </span>
        );
      case "Cliente":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 rounded-lg text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            Cliente (Revertido)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg text-[11px] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-500"></span>
            {rol || "Operador"}
          </span>
        );
    }
  };

  return (
    <div className="bg-[#0c0e12] text-zinc-100 min-h-screen font-sans flex">
      {/* Sidebar fijo con elemento activo */}
      <Sidebar activeItem="usuarios" />

      {/* Contenedor Principal con margen dinámico según estado colapsado */}
      <main className={`flex-1 min-w-0 transition-[margin-left] duration-220 ease-out-expo ml-0 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'} min-h-screen bg-[#0c0e12] flex flex-col overflow-x-hidden`}>
        <Topbar />

        <div className="p-6 md:p-8 max-w-[1920px] w-full mx-auto space-y-6 flex-1">
          
          {/* Encabezado Principal */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-100 tracking-tight" style={{ textWrap: "balance" }}>
                Gestión de Usuarios y Roles
              </h1>
              <p className="text-xs text-zinc-400 font-medium mt-1">
                Administración de cuentas de acceso, asignación de permisos e invitación de operadores
              </p>
            </div>

            <button
              onClick={() => {
                setModalError("");
                setIsCreateModalOpen(true);
              }}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl shadow-sm text-xs flex items-center justify-center gap-2 transition-colors duration-150 btn-press self-start sm:self-auto cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Registrar Nuevo Operador</span>
            </button>
          </div>

          {/* Tarjetas de Métricas de Usuarios con Iconos SVG Limpios */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Empleados */}
            <div className="bg-[#12151c] border border-zinc-800/80 p-4 rounded-2xl flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-semibold">Total Personal</p>
                <h3 className="text-2xl font-extrabold text-zinc-100 font-mono tabular-nums mt-1">{totalEmployees}</h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-zinc-800/80 border border-zinc-700/80 flex items-center justify-center text-zinc-300">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
            </div>

            {/* Administradores */}
            <div className="bg-[#12151c] border border-zinc-800/80 p-4 rounded-2xl flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-semibold">Administradores</p>
                <h3 className="text-2xl font-extrabold text-amber-400 font-mono tabular-nums mt-1">{adminCount}</h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
            </div>

            {/* Vendedores / Cajeros */}
            <div className="bg-[#12151c] border border-zinc-800/80 p-4 rounded-2xl flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-semibold">Vendedores / Cajeros</p>
                <h3 className="text-2xl font-extrabold text-zinc-200 font-mono tabular-nums mt-1">{salesCount}</h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-zinc-800/80 border border-zinc-700/80 flex items-center justify-center text-zinc-300">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
            </div>

            {/* Operadores Activos */}
            <div className="bg-[#12151c] border border-zinc-800/80 p-4 rounded-2xl flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-semibold">Cuentas Activas</p>
                <h3 className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums mt-1">{activeCount}</h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Barra de Filtros y Búsqueda */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                placeholder="Buscar por nombre, correo o CI..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/60 transition-colors"
              />
            </div>

            <div className="flex items-center gap-2">
              {/* Filtro por Rol */}
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-[#0c0e12] border border-zinc-800 text-zinc-300 text-xs font-bold px-3 py-2 rounded-xl outline-none cursor-pointer hover:text-zinc-100 focus:border-amber-500/60 transition-colors"
              >
                <option value="ALL">Todos los Roles</option>
                <option value="Administrador">Administrador</option>
                <option value="Vendedor">Vendedor / Cajero</option>
                <option value="Cliente">Cliente (Revertido)</option>
              </select>

              {/* Filtro por Estado */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#0c0e12] border border-zinc-800 text-zinc-300 text-xs font-bold px-3 py-2 rounded-xl outline-none cursor-pointer hover:text-zinc-100 focus:border-amber-500/60 transition-colors"
              >
                <option value="ALL">Todos los Estados</option>
                <option value="ACTIVE">Activos</option>
                <option value="INACTIVE">Suspendidos</option>
              </select>
            </div>
          </div>

          {/* Tabla de Empleados */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl overflow-hidden shadow-lg">
            {loading ? (
              <div className="py-20 text-center space-y-3">
                <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs text-zinc-400 font-semibold">Cargando operadores del sistema...</p>
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-zinc-100">No se encontraron operadores</h3>
                <p className="text-xs text-zinc-500">Prueba ajustando los filtros de búsqueda.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-zinc-300">
                  <thead className="bg-[#0c0e12] text-[11px] font-bold uppercase text-zinc-400 tracking-wider border-b border-zinc-800/80">
                    <tr>
                      <th className="py-3.5 px-4">Operador / Personal</th>
                      <th className="py-3.5 px-4">Rol en Sistema</th>
                      <th className="py-3.5 px-4">Correo Electrónico</th>
                      <th className="py-3.5 px-4">Teléfono</th>
                      <th className="py-3.5 px-4 text-center">Estado</th>
                      <th className="py-3.5 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {filteredEmployees.map((emp) => {
                      const fullName = `${emp.Persona?.Nombre || ""} ${emp.Persona?.PrimerApellido || ""} ${emp.Persona?.SegundoApellido || ""}`.trim();
                      const initial = emp.Persona?.Nombre ? emp.Persona.Nombre.charAt(0).toUpperCase() : "U";

                      return (
                        <tr key={emp.EmpleadoID} className="hover:bg-zinc-900/50 transition-colors">
                          {/* Operador */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 text-amber-400 font-extrabold text-xs flex items-center justify-center shrink-0">
                                {initial}
                              </div>
                              <div>
                                <p className="font-bold text-zinc-100 text-xs">{fullName || "Sin nombre"}</p>
                                <p className="text-[10px] text-zinc-500 font-mono tabular-nums">CI: {emp.Persona?.CI_NIT || "N/A"}</p>
                              </div>
                            </div>
                          </td>

                          {/* Rol */}
                          <td className="py-3.5 px-4">
                            {renderRoleBadge(emp.CuentaUsuario?.Rol)}
                          </td>

                          {/* Correo */}
                          <td className="py-3.5 px-4 font-mono text-zinc-300 text-[11px]">
                            {emp.CuentaUsuario?.Correo || "Sin correo"}
                          </td>

                          {/* Teléfono */}
                          <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-400">
                            {emp.Persona?.Telefono || "—"}
                          </td>

                          {/* Estado */}
                          <td className="py-3.5 px-4 text-center">
                            {emp.estado ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                Activo
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400"></span>
                                Suspendido
                              </span>
                            )}
                          </td>

                          {/* Acciones */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Botón Editar */}
                              <button
                                onClick={() => handleOpenEdit(emp)}
                                className="p-1.5 bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 text-zinc-300 hover:text-zinc-100 rounded-lg transition-colors duration-150 btn-press cursor-pointer"
                                title="Editar Operador"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>

                              {/* Botón Cambiar Contraseña */}
                              <button
                                onClick={() => handleOpenPasswordModal(emp)}
                                className="p-1.5 bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 text-zinc-300 hover:text-amber-400 rounded-lg transition-colors duration-150 btn-press cursor-pointer"
                                title="Cambiar Contraseña"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                                </svg>
                              </button>

                              {/* Botón Activar/Suspender */}
                              <button
                                onClick={() => handleOpenStatusModal(emp)}
                                className={`p-1.5 rounded-lg border transition-colors duration-150 btn-press cursor-pointer ${
                                  emp.estado
                                    ? "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20 text-amber-400"
                                    : "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400"
                                }`}
                                title={emp.estado ? "Suspender Acceso" : "Activar Acceso"}
                              >
                                {emp.estado ? (
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                  </svg>
                                ) : (
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                )}
                              </button>

                              {/* Botón Eliminar Operador */}
                              {emp.CuentaUsuario?.Correo !== "sclaros724@gmail.com" && (
                                <button
                                  onClick={() => handleOpenDeleteModal(emp)}
                                  className="p-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-lg transition-colors duration-150 btn-press cursor-pointer"
                                  title="Eliminar Operador Permanentemente"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* MODAL 1: REGISTRAR NUEVO OPERADOR */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-xl bg-[#12151c] border border-zinc-800/80 rounded-2xl p-6 sm:p-7 shadow-2xl relative animate-modal-in my-8">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 font-bold">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-100">Registrar Nuevo Operador</h3>
                  <p className="text-xs text-zinc-400">Crea el perfil del operador y envía la invitación de activación por correo</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-red-500/10 border border-red-500/25 rounded-xl text-xs text-red-400 font-semibold mb-4">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {/* Nombres y Apellidos */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Nombre *</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: sanitizeTextOnly(e.target.value) })}
                    placeholder="Ej. Oscar"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Primer Apellido *</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    value={formData.primerApellido}
                    onChange={(e) => setFormData({ ...formData, primerApellido: sanitizeTextOnly(e.target.value) })}
                    placeholder="Ej. Claros"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Segundo Apellido</label>
                  <input
                    type="text"
                    minLength={3}
                    maxLength={50}
                    value={formData.segundoApellido}
                    onChange={(e) => setFormData({ ...formData, segundoApellido: sanitizeTextOnly(e.target.value) })}
                    placeholder="Ej. Davalos"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
              </div>

              {/* CI y Complemento (2 caracteres con checkbox) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Número de CI */}
                <div className="sm:col-span-7">
                  <label className="text-xs font-bold text-zinc-300 block mb-1">CI (Solo números)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    minLength={5}
                    maxLength={10}
                    value={formData.ciNit}
                    onChange={(e) => setFormData({ ...formData, ciNit: sanitizeDigitsOnly(e.target.value, 10) })}
                    placeholder="Ej. 14147585"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>

                {/* Checkbox + Casilla de Complemento (2 caracteres) */}
                <div className="sm:col-span-5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5 mb-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.tieneComplemento}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tieneComplemento: e.target.checked,
                          ciComplemento: e.target.checked ? formData.ciComplemento : ""
                        })
                      }
                      className="rounded border-zinc-700 bg-[#0c0e12] accent-amber-500 w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>Complemento (opcional)</span>
                  </label>
                  <input
                    type="text"
                    disabled={!formData.tieneComplemento}
                    maxLength={2}
                    value={formData.ciComplemento}
                    onChange={(e) => setFormData({ ...formData, ciComplemento: sanitizeComplemento(e.target.value) })}
                    placeholder={formData.tieneComplemento ? "Ej. 2B" : "—"}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-mono uppercase tabular-nums text-center outline-none transition-colors ${
                      formData.tieneComplemento
                        ? "bg-[#0c0e12] border-amber-500/50 text-amber-300 focus:border-amber-400"
                        : "bg-zinc-900/50 border-zinc-800/60 text-zinc-600 cursor-not-allowed"
                    }`}
                  />
                </div>
              </div>

              {/* Teléfono y Dirección Domiciliaria */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Teléfono</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    minLength={7}
                    maxLength={8}
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: sanitizeDigitsOnly(e.target.value, 8) })}
                    placeholder="Ej. 67524675"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>

                <div className="sm:col-span-8">
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Dirección Domiciliaria</label>
                  <input
                    type="text"
                    minLength={3}
                    maxLength={120}
                    value={formData.direccion}
                    onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                    placeholder="Ej. Av. Blanco Galindo Km 5, Cochabamba"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
              </div>

              {/* Correo y Rol */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Correo Electrónico de Acceso *</label>
                  <input
                    type="email"
                    required
                    value={formData.correo}
                    onChange={(e) => setFormData({ ...formData, correo: e.target.value })}
                    placeholder="operador@ferreteria.com"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Rol en el Sistema *</label>
                  <select
                    value={formData.rol}
                    onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 cursor-pointer font-bold transition-colors"
                  >
                    <option value="Administrador">Administrador (Acceso Total)</option>
                    <option value="Vendedor">Vendedor (Vendedor / Cajero)</option>
                  </select>
                </div>
              </div>

              {/* Notificación de Onboarding y Seguridad */}
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl flex items-start gap-3">
                <div className="w-5 h-5 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="text-[11px] text-zinc-300 leading-relaxed">
                  <strong className="text-zinc-100 font-bold block mb-0.5">Invitación y Activación por Correo:</strong>
                  Se enviará un correo de bienvenida automático a la dirección ingresada con un enlace de activación seguro para que el operador configure su propia contraseña personal.
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-colors duration-150 btn-press cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors duration-150 btn-press cursor-pointer disabled:opacity-50"
                >
                  {modalLoading && (
                    <div className="w-3.5 h-3.5 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin"></div>
                  )}
                  <span>{modalLoading ? "Enviando Invitación..." : "Registrar y Enviar Invitación"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDITAR OPERADOR */}
      {isEditModalOpen && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-xl bg-[#12151c] border border-zinc-800/80 rounded-2xl p-6 sm:p-7 shadow-2xl relative animate-modal-in my-8">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-amber-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-100">Editar Datos del Operador</h3>
                  <p className="text-xs text-zinc-400">Modifica la información y rol asignado</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-red-500/10 border border-red-500/25 rounded-xl text-xs text-red-400 font-semibold mb-4">
                {modalError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              {/* Nombres y Apellidos */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Nombre *</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    value={editFormData.nombre}
                    onChange={(e) => setEditFormData({ ...editFormData, nombre: sanitizeTextOnly(e.target.value) })}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Primer Apellido *</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    value={editFormData.primerApellido}
                    onChange={(e) => setEditFormData({ ...editFormData, primerApellido: sanitizeTextOnly(e.target.value) })}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Segundo Apellido</label>
                  <input
                    type="text"
                    minLength={3}
                    maxLength={50}
                    value={editFormData.segundoApellido}
                    onChange={(e) => setEditFormData({ ...editFormData, segundoApellido: sanitizeTextOnly(e.target.value) })}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
              </div>

              {/* CI y Complemento (2 caracteres con checkbox) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Número de CI */}
                <div className="sm:col-span-7">
                  <label className="text-xs font-bold text-zinc-300 block mb-1">CI (Solo números)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    minLength={5}
                    maxLength={10}
                    value={editFormData.ciNit}
                    onChange={(e) => setEditFormData({ ...editFormData, ciNit: sanitizeDigitsOnly(e.target.value, 10) })}
                    placeholder="Ej. 14147585"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>

                {/* Checkbox + Casilla de Complemento (2 caracteres) */}
                <div className="sm:col-span-5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5 mb-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editFormData.tieneComplemento}
                      onChange={(e) =>
                        setEditFormData({
                          ...editFormData,
                          tieneComplemento: e.target.checked,
                          ciComplemento: e.target.checked ? editFormData.ciComplemento : ""
                        })
                      }
                      className="rounded border-zinc-700 bg-[#0c0e12] accent-amber-500 w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>Complemento (opcional)</span>
                  </label>
                  <input
                    type="text"
                    disabled={!editFormData.tieneComplemento}
                    maxLength={2}
                    value={editFormData.ciComplemento}
                    onChange={(e) => setEditFormData({ ...editFormData, ciComplemento: sanitizeComplemento(e.target.value) })}
                    placeholder={editFormData.tieneComplemento ? "Ej. 2B" : "—"}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-mono uppercase tabular-nums text-center outline-none transition-colors ${
                      editFormData.tieneComplemento
                        ? "bg-[#0c0e12] border-amber-500/50 text-amber-300 focus:border-amber-400"
                        : "bg-zinc-900/50 border-zinc-800/60 text-zinc-600 cursor-not-allowed"
                    }`}
                  />
                </div>
              </div>

              {/* Teléfono y Dirección Domiciliaria */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Teléfono</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    minLength={7}
                    maxLength={8}
                    value={editFormData.telefono}
                    onChange={(e) => setEditFormData({ ...editFormData, telefono: sanitizeDigitsOnly(e.target.value, 8) })}
                    placeholder="Ej. 67524675"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>

                <div className="sm:col-span-8">
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Dirección Domiciliaria</label>
                  <input
                    type="text"
                    minLength={3}
                    maxLength={120}
                    value={editFormData.direccion}
                    onChange={(e) => setEditFormData({ ...editFormData, direccion: e.target.value })}
                    placeholder="Ej. Av. Blanco Galindo Km 5, Cochabamba"
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>
              </div>

              {/* Correo y Rol */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Correo de Acceso *</label>
                  <input
                    type="email"
                    required
                    value={editFormData.correo}
                    onChange={(e) => setEditFormData({ ...editFormData, correo: e.target.value })}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 font-mono outline-none focus:border-amber-500/60 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Rol en el Sistema *</label>
                  <select
                    value={editFormData.rol}
                    onChange={(e) => setEditFormData({ ...editFormData, rol: e.target.value })}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 font-bold cursor-pointer transition-colors"
                  >
                    <option value="Administrador">Administrador (Acceso Total)</option>
                    <option value="Vendedor">Vendedor (Vendedor / Cajero POS)</option>
                    <option value="Cliente">Cliente (Revertir acceso a cliente de tienda)</option>
                  </select>
                </div>
              </div>

              {/* Advertencia contextual si se revierte a Cliente */}
              {editFormData.rol === 'Cliente' && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-start gap-2.5 animate-fade-in">
                  <svg className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div className="text-[11px] text-amber-200 leading-relaxed">
                    <strong className="text-amber-300 font-bold block mb-0.5">Reversión de Acceso a Cliente:</strong>
                    El usuario perderá acceso inmediato al Punto de Venta (POS) y al panel administrativo. Al iniciar sesión, accederá únicamente como cliente al catálogo de compras de la tienda.
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-colors duration-150 btn-press cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-bold transition-colors duration-150 btn-press cursor-pointer disabled:opacity-50"
                >
                  {modalLoading ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CAMBIAR CONTRASEÑA DIRECTA */}
      {isPasswordModalOpen && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#12151c] border border-zinc-800/80 rounded-2xl p-6 sm:p-7 shadow-2xl relative animate-modal-in">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-100">Cambiar Contraseña</h3>
                  <p className="text-xs text-zinc-400">
                    Operador: <strong className="text-zinc-100">{selectedEmployee.Persona?.Nombre}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-red-500/10 border border-red-500/25 rounded-xl text-xs text-red-400 font-semibold mb-4">
                {modalError}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Nueva Contraseña *</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Confirmar Nueva Contraseña *</label>
                <input
                  type="password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repite la contraseña"
                  className="w-full bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-colors duration-150 btn-press cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-bold transition-colors duration-150 btn-press cursor-pointer disabled:opacity-50"
                >
                  {modalLoading ? "Actualizando..." : "Actualizar Clave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: CONFIRMACIÓN DE ACTIVAR / SUSPENDER OPERADOR */}
      {isStatusModalOpen && targetEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div
            className={`w-full max-w-md bg-[#12151c] border ${
              targetEmployee.estado ? "border-red-500/30" : "border-emerald-500/30"
            } rounded-2xl p-6 sm:p-7 shadow-2xl relative space-y-5 animate-modal-in`}
          >
            {/* Encabezado del Modal con Icono Distintivo */}
            <div className="flex items-start justify-between border-b border-zinc-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 ${
                    targetEmployee.estado
                      ? "bg-red-500/10 border border-red-500/25 text-red-400"
                      : "bg-emerald-500/10 border border-emerald-500/25 text-emerald-400"
                  }`}
                >
                  {targetEmployee.estado ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-100">
                    {targetEmployee.estado ? "¿Suspender Acceso del Operador?" : "¿Activar Acceso del Operador?"}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {targetEmployee.estado
                      ? "Inhabilitar temporalmente el inicio de sesión."
                      : "Habilitar credenciales y permisos en el sistema."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!statusActionLoading) {
                    setIsStatusModalOpen(false);
                    setTargetEmployee(null);
                  }
                }}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Ficha de Información del Operador */}
            <div className="bg-[#0c0e12] border border-zinc-800/80 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 text-amber-400 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {targetEmployee.Persona?.Nombre ? targetEmployee.Persona.Nombre.charAt(0).toUpperCase() : "U"}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-100">
                    {`${targetEmployee.Persona?.Nombre || ""} ${targetEmployee.Persona?.PrimerApellido || ""} ${targetEmployee.Persona?.SegundoApellido || ""}`.trim() || "Operador"}
                  </h4>
                  <p className="text-[11px] font-mono text-zinc-300">
                    {targetEmployee.CuentaUsuario?.Correo || "Sin correo"}
                  </p>
                  <p className="text-[10px] text-zinc-500 font-mono tabular-nums">
                    CI: {targetEmployee.Persona?.CI_NIT || "N/A"}
                  </p>
                </div>
              </div>

              <div>
                {renderRoleBadge(targetEmployee.CuentaUsuario?.Rol)}
              </div>
            </div>

            {/* Mensaje Explicativo / Contextual */}
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                targetEmployee.estado
                  ? "bg-red-500/10 border-red-500/20 text-red-200"
                  : "bg-emerald-500/10 border-emerald-500/20 text-emerald-200"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${targetEmployee.estado ? "bg-red-400" : "bg-emerald-400"}`} />
                <p>
                  {targetEmployee.estado
                    ? "Al suspender la cuenta, el operador no podrá ingresar al POS, realizar ventas ni acceder a los módulos hasta que sea reactivado por un administrador."
                    : "Al activar la cuenta, el operador podrá iniciar sesión inmediatamente con sus credenciales y desempeñar las funciones de su rol asignado."}
                </p>
              </div>
            </div>

            {/* Botones de Acción */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                disabled={statusActionLoading}
                onClick={() => {
                  setIsStatusModalOpen(false);
                  setTargetEmployee(null);
                }}
                className="w-1/2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-zinc-100 font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={statusActionLoading}
                onClick={handleConfirmStatusToggle}
                className={`w-1/2 py-2.5 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors duration-150 btn-press cursor-pointer disabled:opacity-50 ${
                  targetEmployee.estado
                    ? "bg-red-600 hover:bg-red-500 text-white"
                    : "bg-emerald-600 hover:bg-emerald-500 text-white"
                }`}
              >
                {statusActionLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Procesando...</span>
                  </>
                ) : (
                  <span>
                    {targetEmployee.estado ? "Confirmar Suspensión" : "Confirmar Activación"}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: CONFIRMACIÓN DE ELIMINACIÓN DE OPERADOR */}
      {isDeleteModalOpen && employeeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#12151c] border border-red-500/30 rounded-2xl p-6 shadow-2xl relative animate-modal-in space-y-5">
            {/* Cabecera */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-zinc-100">¿Eliminar Operador del Sistema?</h3>
                <p className="text-xs text-zinc-400">Esta acción no se puede deshacer.</p>
              </div>
            </div>

            {/* Ficha Resumen del Operador */}
            <div className="bg-[#0c0e12] border border-zinc-800/80 rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-semibold">Operador:</span>
                <span className="font-bold text-zinc-200">
                  {`${employeeToDelete.Persona?.Nombre || ""} ${employeeToDelete.Persona?.PrimerApellido || ""} ${employeeToDelete.Persona?.SegundoApellido || ""}`.trim() || "Sin nombre"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-semibold">Rol:</span>
                <span>{renderRoleBadge(employeeToDelete.CuentaUsuario?.Rol)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-semibold">Correo:</span>
                <span className="font-mono text-zinc-300">{employeeToDelete.CuentaUsuario?.Correo || "N/A"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-semibold">CI:</span>
                <span className="font-mono tabular-nums text-zinc-300">{employeeToDelete.Persona?.CI_NIT || "N/A"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-semibold">Estado actual:</span>
                <span className={`font-semibold ${employeeToDelete.estado ? "text-emerald-400" : "text-red-400"}`}>
                  {employeeToDelete.estado ? "Activo" : "Suspendido"}
                </span>
              </div>
            </div>

            {/* Mensaje de Advertencia */}
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-200">
              <div className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-red-400 shrink-0 mt-1.5" />
                <p>
                  El usuario será retirado permanentemente de la lista de operadores y sus credenciales de acceso quedarán revocadas de inmediato.
                </p>
              </div>
            </div>

            {/* Botones de Acción */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setEmployeeToDelete(null);
                }}
                className="w-1/2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-zinc-100 font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleConfirmDelete}
                className="w-1/2 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors duration-150 btn-press cursor-pointer shadow-lg shadow-red-500/20"
              >
                {deleteLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span>Eliminar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST FLOTANTE */}
      {toast.show && (
        <div
          className={`fixed bottom-6 right-6 z-50 max-w-sm w-full bg-[#12151c] border rounded-xl shadow-2xl px-4 py-3.5 flex items-center gap-3 animate-toast-in ${
            toast.type === "error"
              ? "border-red-500/30 text-red-200"
              : "border-emerald-500/30 text-emerald-200"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.type === "error" ? "bg-red-400" : "bg-emerald-400"
            }`}
          />
          <p className="text-xs font-bold text-zinc-100 flex-1">{toast.message}</p>
        </div>
      )}
    </div>
  );
}

export default UserManagement;

