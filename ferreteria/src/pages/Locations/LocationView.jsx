import React, { useState, useEffect } from "react";
import { getLocations, createLocation, updateLocation, deleteLocation, getWarehouses } from "../../services/api";
import Sidebar from "../../components/sidebar/sidebar";
import Topbar from "../../components/topbar/topbar";
import { useSidebar } from "../../context/SidebarContext";
import { validateTextField } from "../../utils/validators";

function LocationView() {
  const { isCollapsed } = useSidebar();
  const [locations, setLocations] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeMenu, setActiveMenu] = useState("productos-ubicaciones");

  // Modal Upsert Ubicación
  const [isUpsertModalOpen, setIsUpsertModalOpen] = useState(false);
  const [upsertMode, setUpsertMode] = useState("create"); // 'create' | 'edit'
  const [locationId, setLocationId] = useState(null);
  const [almacenId, setAlmacenId] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [formError, setFormError] = useState("");

  // Modal Delete
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [locationToDelete, setLocationToDelete] = useState(null);

  // Toast
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState("success");
  const [showToast, setShowToast] = useState(false);

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const playSuccessSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const playNote = (freq, start, duration) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.15, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };
      const now = audioCtx.currentTime;
      playNote(523.25, now, 0.3);
      playNote(659.25, now + 0.08, 0.4);
    } catch (e) {
      console.warn("Audio Context error:", e);
    }
  };

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  const loadData = async () => {
    try {
      const [lData, wData] = await Promise.all([getLocations(), getWarehouses()]);
      setLocations(lData);
      setWarehouses(wData);
      if (wData.length > 0 && !almacenId) {
        setAlmacenId(wData[0].AlmacenID.toString());
      }
    } catch (err) {
      console.error("Error al cargar ubicaciones/almacenes:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openUpsertModal = (mode, loc = null) => {
    setUpsertMode(mode);
    setFormError("");
    if (mode === "edit" && loc) {
      setLocationId(loc.UbicacionID);
      setAlmacenId(loc.AlmacenID ? loc.AlmacenID.toString() : (warehouses[0]?.AlmacenID?.toString() || ""));
      setDescripcion(loc.Descripcion || "");
    } else {
      setLocationId(null);
      setAlmacenId(warehouses[0]?.AlmacenID?.toString() || "");
      setDescripcion("");
    }
    setIsUpsertModalOpen(true);
  };

  const handleUpsertSubmit = (e) => {
    e.preventDefault();
    if (!almacenId) {
      setFormError("Debes seleccionar un almacén.");
      return;
    }
    const descError = validateTextField(descripcion, {
      label: "La descripción del estante/pasillo",
      required: true,
      minLength: 3,
      minLetters: 2
    });
    if (descError) {
      setFormError(descError);
      return;
    }

    const data = { AlmacenID: parseInt(almacenId), Descripcion: descripcion.trim() };

    if (upsertMode === "create") {
      createLocation(data)
        .then((newLoc) => {
          setLocations([...locations, newLoc]);
          setToastType("success");
          setToastMessage("¡Ubicación registrada con éxito!");
          setShowToast(true);
          playSuccessSound();
          setIsUpsertModalOpen(false);
          loadData();
        })
        .catch((err) => {
          console.error("Error al crear ubicación:", err);
          setFormError("Error al crear la ubicación.");
        });
    } else {
      updateLocation(locationId, data)
        .then((updated) => {
          setLocations(locations.map((l) => (l.UbicacionID === locationId ? updated : l)));
          setToastType("success");
          setToastMessage("¡Ubicación actualizada con éxito!");
          setShowToast(true);
          playSuccessSound();
          setIsUpsertModalOpen(false);
          loadData();
        })
        .catch((err) => {
          console.error("Error al actualizar ubicación:", err);
          setFormError("Error al actualizar la ubicación.");
        });
    }
  };

  const openDeleteModal = (loc) => {
    setLocationToDelete(loc);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (locationToDelete) {
      deleteLocation(locationToDelete.UbicacionID)
        .then(() => {
          setLocations(locations.filter((l) => l.UbicacionID !== locationToDelete.UbicacionID));
          setToastType("success");
          setToastMessage("¡Ubicación eliminada con éxito!");
          setShowToast(true);
          playSuccessSound();
          setIsDeleteModalOpen(false);
          setLocationToDelete(null);
        })
        .catch((err) => {
          console.error("Error al eliminar ubicación:", err);
          const msg = err?.response?.data?.message || "No se pudo eliminar la ubicación.";
          setToastType("error");
          setToastMessage(msg);
          setShowToast(true);
          setIsDeleteModalOpen(false);
          setLocationToDelete(null);
        });
    }
  };

  const filteredLocations = locations.filter((loc) => {
    const desc = loc.Descripcion ? loc.Descripcion.toLowerCase() : "";
    const whName = loc.Almacen && loc.Almacen.Nombre ? loc.Almacen.Nombre.toLowerCase() : "";
    const query = searchTerm.toLowerCase();
    return desc.includes(query) || whName.includes(query);
  });

  const totalItems = filteredLocations.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentPageLocations = filteredLocations.slice(startIndex, endIndex);

  return (
    <div className="bg-[#0c0e12] text-zinc-100 min-h-screen font-sans flex">
      <Sidebar activeItem={activeMenu} />

      <main className={`flex-1 min-w-0 transition-[margin-left] duration-220 ease-out-expo ml-0 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'} min-h-screen bg-[#0c0e12] flex flex-col`}>
        <Topbar />

        <div className="p-6 md:p-8 max-w-[1920px] w-full mx-auto space-y-6 flex-1">
          {/* Encabezado */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1
                className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100"
                style={{ textWrap: 'balance' }}
              >
                Gestión de Ubicaciones
              </h1>
              <p className="text-zinc-400 text-sm mt-1 max-w-[65ch]">
                Administra la posición física de estantes, niveles y pasillos dentro de cada almacén.
              </p>
            </div>
            <button
              onClick={() => openUpsertModal("create")}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl transition-colors duration-150 btn-press active:scale-[0.97] text-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Registrar Ubicación
            </button>
          </div>

          {/* Controles de Búsqueda */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400 order-2 sm:order-1">
              <span>Mostrar</span>
              <select
                value={itemsPerPage}
                onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                className="bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-mono tabular-nums text-xs font-bold outline-none focus:border-amber-500/60 cursor-pointer transition-colors duration-150"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>entradas</span>
            </div>

            <div className="relative w-full sm:max-w-md order-1 sm:order-2">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-500">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                placeholder="Buscar por pasillo, estante o almacén..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full pl-9 pr-4 py-2 bg-[#0c0e12] border border-zinc-800 rounded-lg focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/20 text-sm text-zinc-100 placeholder-zinc-500 transition-colors duration-150 outline-none"
              />
            </div>
          </div>

          {/* Tabla de Ubicaciones */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left text-zinc-300">
                <thead className="text-xs uppercase bg-[#0c0e12] text-zinc-400 border-b border-zinc-800/80">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold tracking-wider w-24">ID</th>
                    <th className="px-6 py-3.5 font-semibold tracking-wider">Almacén Perteneciente</th>
                    <th className="px-6 py-3.5 font-semibold tracking-wider">Descripción / Pasillo / Estante</th>
                    <th className="px-6 py-3.5 font-semibold tracking-wider text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {currentPageLocations.length > 0 ? (
                    currentPageLocations.map((loc) => (
                      <tr key={loc.UbicacionID} className="hover:bg-zinc-800/30 transition-colors duration-150">
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-400 font-mono tabular-nums text-xs font-semibold">
                            #{loc.UbicacionID}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-zinc-100 font-semibold">
                          {loc.Almacen ? loc.Almacen.Nombre : <span className="text-zinc-500 italic text-xs">Sin Almacén</span>}
                        </td>
                        <td className="px-6 py-3.5 text-zinc-200 font-medium">
                          {loc.Descripcion}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-right text-xs font-semibold space-x-2">
                          <button
                            onClick={() => openUpsertModal("edit", loc)}
                            className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/25 text-amber-400 hover:bg-amber-500 hover:text-zinc-950 rounded-lg text-xs font-bold transition-colors duration-150 btn-press active:scale-[0.97]"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => openDeleteModal(loc)}
                            className="px-3 py-1.5 bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-600 hover:text-white rounded-lg text-xs font-bold transition-colors duration-150 btn-press active:scale-[0.97]"
                          >
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="px-6 py-12 text-center text-zinc-500 text-sm font-medium">
                        No se encontraron ubicaciones registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pie de Tabla */}
            <div className="px-6 py-4 bg-[#0c0e12] border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs font-medium text-zinc-400">
                Mostrando <span className="font-mono tabular-nums font-bold text-amber-400">{totalItems > 0 ? startIndex + 1 : 0}</span> a <span className="font-mono tabular-nums font-bold text-amber-400">{endIndex}</span> de <span className="font-mono tabular-nums font-bold text-zinc-200">{totalItems}</span> entradas
              </div>
              {totalPages > 1 && (
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 bg-[#12151c] border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:border-zinc-700 rounded-lg text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 btn-press active:scale-[0.97]"
                  >
                    Anterior
                  </button>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 bg-[#12151c] border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:border-zinc-700 rounded-lg text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 btn-press active:scale-[0.97]"
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Modal Upsert Ubicación */}
      {isUpsertModalOpen && (
        <div className="bg-black/75 fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-modal-in">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 flex-shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-zinc-100">
                  {upsertMode === "create" ? "Registrar Nueva Ubicación" : "Editar Ubicación"}
                </h3>
                <p className="text-zinc-400 text-xs">Asigna la ubicación física dentro del depósito.</p>
              </div>
            </div>

            {formError && (
              <div className="p-3 bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-semibold rounded-lg flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-400 flex-shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleUpsertSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300 block">
                  Almacén Perteneciente <span className="text-amber-400">*</span>
                </label>
                <select
                  value={almacenId}
                  onChange={(e) => setAlmacenId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-sm text-zinc-100 outline-none focus:border-amber-500/60 cursor-pointer transition-colors duration-150"
                  required
                >
                  <option value="" disabled>Seleccione un almacén...</option>
                  {warehouses.map((wh) => (
                    <option key={wh.AlmacenID} value={wh.AlmacenID.toString()} className="bg-[#12151c] text-zinc-100 font-semibold">
                      {wh.Nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300 block">
                  Pasillo / Estante / Descripción <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  minLength={3}
                  placeholder="Ej. Pasillo 3, Estante B - Nivel 2..."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/20 transition-colors duration-150"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUpsertModalOpen(false)}
                  className="px-4 py-2 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/50 text-zinc-300 font-semibold rounded-lg text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-lg text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
                >
                  {upsertMode === "create" ? "Registrar Ubicación" : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Borrado */}
      {isDeleteModalOpen && (
        <div className="bg-black/75 fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-modal-in">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 flex-shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-zinc-100">¿Confirmar eliminación?</h3>
                <p className="text-zinc-400 text-xs">Esta acción no se puede revertir.</p>
              </div>
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed">
              ¿Deseas eliminar permanentemente la ubicación <span className="font-bold text-zinc-100">"{locationToDelete?.Descripcion}"</span>?
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/50 text-zinc-300 font-semibold rounded-lg text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {showToast && (
        <div
          className={`fixed top-20 right-8 z-50 max-w-md w-full bg-[#12151c] border rounded-xl p-4 shadow-2xl flex items-start gap-3 animate-toast-in ${
            toastType === "error" ? "border-amber-500/40" : "border-emerald-500/30"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${
              toastType === "error"
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                : "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
            }`}
          >
            {toastType === "error" ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
          </div>
          <div className="flex-1 min-w-0">
            {toastType === "error" && (
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-400 mb-0.5">Acción no permitida</p>
            )}
            <p className="text-zinc-100 text-xs sm:text-sm font-semibold leading-snug">{toastMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowToast(false)}
            className="text-zinc-400 hover:text-zinc-100 p-1 rounded-lg transition-colors duration-150 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default LocationView;
