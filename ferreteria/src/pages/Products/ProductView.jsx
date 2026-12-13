import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getProducts, deleteProduct, getLots, createLots, getKardex, recordInventoryAdjustment } from "../../services/api";
import Sidebar from "../../components/sidebar/sidebar";
import Topbar from "../../components/topbar/topbar";
import { useSidebar } from "../../context/SidebarContext";
import {
  blockNegativeNumberKeyDown,
  sanitizePositiveNumberInput,
  validateTextField
} from "../../utils/validators";

function ProductView() {
  const { isCollapsed } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeMenu, setActiveMenu] = useState("productos-lista");

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  // Menú desplegable activo por fila
  const [openMenuId, setOpenMenuId] = useState(null);

  // Modal Ver Detalle de Producto
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);

  // Modal Historial de Existencias
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyProduct, setHistoryProduct] = useState(null);
  const historyOpenedForRef = useRef(null);

  // Modal Eliminación
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);

  // Modal Stock de Apertura Multi-fila (Estilo Referencia ERP)
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockProduct, setStockProduct] = useState(null);
  const [stockRows, setStockRows] = useState([]);
  const [stockError, setStockError] = useState("");

  // Toast & Sonido
  const [toastMessage, setToastMessage] = useState("");
  const [showToast, setShowToast] = useState(false);

  const playSuccessSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const playNote = (frequency, startTime, duration) => {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.15, startTime + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
      };
      const now = audioCtx.currentTime;
      playNote(523.25, now, 0.3);
      playNote(659.25, now + 0.08, 0.4);
    } catch (e) {
      console.warn("Audio Context bloqueado:", e);
    }
  };

  const fetchAllProducts = () => {
    getProducts()
      .then((data) => {
        setProducts(data);
        if (location.state && location.state.openStockModalFor) {
          const target = data.find((p) => p.ProductoID === location.state.openStockModalFor);
          if (target) {
            openStockModal(target);
          }
        }
      })
      .catch((err) => console.error("Error al obtener productos:", err));
  };

  useEffect(() => {
    fetchAllProducts();
  }, []);

  useEffect(() => {
    if (location.state && location.state.message) {
      setToastMessage(location.state.message);
      setShowToast(true);
      playSuccessSound();
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  // Handlers para Modales
  const openDetailModal = (product) => {
    setDetailProduct(product);
    setIsDetailModalOpen(true);
    setOpenMenuId(null);
  };

  // Estado para el historial de lotes y movimientos Kardex
  const [productLotsHistory, setProductLotsHistory] = useState([]);
  const [productKardexHistory, setProductKardexHistory] = useState([]);

  // Estado para Modal de Baja / Merma por daño, rotura o vencimiento
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustProduct, setAdjustProduct] = useState(null);
  const [adjustLots, setAdjustLots] = useState([]);
  const [adjustLoteId, setAdjustLoteId] = useState("");
  const [adjustType, setAdjustType] = useState("MERMA_DANO");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustError, setAdjustError] = useState("");
  const [isSavingAdjust, setIsSavingAdjust] = useState(false);

  const openAdjustModal = (product) => {
    setAdjustProduct(product);
    setAdjustLoteId("");
    setAdjustType("MERMA_DANO");
    setAdjustQty("1");
    setAdjustReason("");
    setAdjustError("");
    setOpenMenuId(null);
    setIsAdjustModalOpen(true);
    getLots(product.ProductoID)
      .then((data) => {
        const list = Array.isArray(data) ? data.filter((l) => (l.Stock || 0) > 0) : [];
        setAdjustLots(list);
        if (list.length > 0) {
          setAdjustLoteId(String(list[0].LoteID));
        }
      })
      .catch(() => setAdjustLots([]));
  };

  const handleSaveAdjust = async (e) => {
    e.preventDefault();
    if (!adjustProduct) return;
    setAdjustError("");

    const selectedLot = adjustLots.find((l) => String(l.LoteID) === String(adjustLoteId));
    if (!selectedLot) {
      setAdjustError("Debes seleccionar el lote afectado.");
      return;
    }

    const qtyNum = parseInt(adjustQty, 10);
    const maxAllowed = parseInt(selectedLot.Stock || 0, 10);

    if (isNaN(qtyNum) || qtyNum <= 0) {
      setAdjustError("Ingresa una cantidad válida mayor a 0.");
      return;
    }
    if (qtyNum > maxAllowed) {
      setAdjustError(`La cantidad (${qtyNum}) supera el stock disponible del lote #${selectedLot.LoteID} (${maxAllowed} ${adjustProduct.Unidad?.Nombre || "unid."}).`);
      return;
    }
    if (!adjustReason.trim() || adjustReason.trim().length < 4) {
      setAdjustError("Describe brevemente el motivo de la baja o merma (mínimo 4 caracteres).");
      return;
    }

    let responsable = "Administrador";
    try {
      const saved = localStorage.getItem("cyc_user_session");
      if (saved) {
        const u = JSON.parse(saved);
        if (u?.Nombre) responsable = u.Nombre;
      }
    } catch {}

    setIsSavingAdjust(true);
    try {
      await recordInventoryAdjustment({
        ProductoID: adjustProduct.ProductoID,
        LoteID: adjustLoteId ? parseInt(adjustLoteId, 10) : null,
        tipoAjuste: adjustType,
        cantidad: qtyNum,
        motivo: adjustReason.trim(),
        documentoReferencia: `BAJA-${adjustProduct.ProductoID}-${Date.now().toString().slice(-4)}`,
        usuarioResponsable: responsable
      });
      setIsAdjustModalOpen(false);
      setToastMessage(`Baja registrada (-${qtyNum} ${adjustProduct.Unidad?.Nombre || "unid."}) para "${adjustProduct.Nombre}" en el Kardex.`);
      setShowToast(true);
      playSuccessSound();
      fetchAllProducts();
    } catch (err) {
      console.error("Error registrando baja/merma:", err);
      setAdjustError(err?.response?.data?.message || "No se pudo registrar la baja de inventario.");
    } finally {
      setIsSavingAdjust(false);
    }
  };

  const openHistoryModal = (product) => {
    setHistoryProduct(product);
    setIsHistoryModalOpen(true);
    setOpenMenuId(null);
    getLots(product.ProductoID)
      .then((data) => setProductLotsHistory(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Error al obtener historial de lotes:", err));
    getKardex({ ProductoID: product.ProductoID, limit: 200 })
      .then((data) => setProductKardexHistory(Array.isArray(data) ? data : []))
      .catch((err) => {
        console.error("Error al obtener historial Kardex:", err);
        setProductKardexHistory([]);
      });
  };

  const closeHistoryModal = () => {
    setIsHistoryModalOpen(false);
    // Limpiar el parámetro de la URL para que no persista si el usuario navega o refresca
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.has("openHistory") || searchParams.has("historialId")) {
      searchParams.delete("openHistory");
      searchParams.delete("historialId");
      const newSearch = searchParams.toString();
      navigate(`${location.pathname}${newSearch ? `?${newSearch}` : ""}`, { replace: true, state: {} });
    }
  };

  // Abrir automáticamente el Historial de Existencias si se recibe el ID por URL o state
  useEffect(() => {
    if (products.length === 0) return;
    const searchParams = new URLSearchParams(location.search);
    const historyIdFromUrl = searchParams.get("openHistory") || searchParams.get("historialId");
    const historyIdFromState = location.state?.openHistoryFor;
    const rawTargetId = historyIdFromUrl || historyIdFromState;

    if (!rawTargetId) return;
    const targetId = parseInt(rawTargetId, 10);
    if (!targetId || isNaN(targetId)) return;

    if (historyOpenedForRef.current !== targetId) {
      const target = products.find((p) => p.ProductoID === targetId);
      if (target) {
        historyOpenedForRef.current = targetId;
        openHistoryModal(target);
        if (target.Nombre) {
          setSearchTerm(target.Nombre);
        }
      }
    }
  }, [products, location.search, location.state]);

  const openDeleteModal = (product) => {
    setProductToDelete(product);
    setIsDeleteModalOpen(true);
    setOpenMenuId(null);
  };

  const confirmDelete = () => {
    if (productToDelete) {
      deleteProduct(productToDelete.ProductoID)
        .then(() => {
          setProducts(products.filter((p) => p.ProductoID !== productToDelete.ProductoID));
          setToastMessage("¡Producto eliminado con éxito!");
          setShowToast(true);
          playSuccessSound();
          setIsDeleteModalOpen(false);
          setProductToDelete(null);
        })
        .catch((err) => {
          console.error("Error al eliminar producto:", err);
          setToastMessage(err.response?.data?.message || "Error al eliminar el producto en la base de datos.");
          setShowToast(true);
          setIsDeleteModalOpen(false);
        });
    }
  };

  // Abrir Modal de Stock de Apertura consultando Lotes existentes
  const openStockModal = (product) => {
    const hoy = new Date().toISOString().slice(0, 16);
    setStockProduct(product);
    setStockError("");
    setOpenMenuId(null);

    getLots(product.ProductoID)
      .then((existing) => {
        const mapped = existing.map((l) => ({
          id: l.LoteID,
          cantidad: l.Stock.toString(),
          costo: product.PrecioCompra ? product.PrecioCompra.toString() : "",
          fecha: l.fecha_creacion ? new Date(l.fecha_creacion).toISOString().slice(0, 16) : hoy,
          fechaVencimiento: l.FechaVencimiento ? l.FechaVencimiento.toString().slice(0, 10) : "",
          nota: l.NotaLote || l.NumeroLote || "Stock de apertura",
          isRegistered: true
        }));

        mapped.push({
          id: Date.now(),
          cantidad: "",
          costo: product.PrecioCompra ? product.PrecioCompra.toString() : "",
          fecha: hoy,
          fechaVencimiento: "",
          nota: "",
          isRegistered: false
        });

        setStockRows(mapped);
        setIsStockModalOpen(true);
      })
      .catch((err) => {
        console.error("Error al cargar lotes:", err);
        setStockRows([
          {
            id: Date.now(),
            cantidad: "",
            costo: product.PrecioCompra ? product.PrecioCompra.toString() : "",
            fecha: hoy,
            fechaVencimiento: "",
            nota: "Stock inicial de apertura",
            isRegistered: false
          }
        ]);
        setIsStockModalOpen(true);
      });
  };

  // Agregar nueva fila al modal de Stock de Apertura
  const addStockRow = () => {
    const hoy = new Date().toISOString().slice(0, 16);
    setStockRows((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        cantidad: "",
        costo: stockProduct?.PrecioCompra ? stockProduct.PrecioCompra.toString() : "",
        fecha: hoy,
        fechaVencimiento: "",
        nota: "",
        isRegistered: false
      }
    ]);
  };

  // Eliminar fila (solo permitida para las nuevas no guardadas)
  const removeStockRow = (id) => {
    setStockRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Actualizar campo de fila
  const handleStockRowChange = (id, field, value) => {
    const nextValue = (field === "cantidad" || field === "costo")
      ? sanitizePositiveNumberInput(value)
      : value;
    setStockError("");
    setStockRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: nextValue } : r))
    );
  };

  // Guardar nuevos Lotes mediante API POST /lots
  const handleSaveStock = (e) => {
    e.preventDefault();
    setStockError("");

    const invalidQtyRow = stockRows.find(
      (r) => !r.isRegistered && r.cantidad !== "" && (isNaN(parseFloat(r.cantidad)) || parseFloat(r.cantidad) <= 0)
    );
    if (invalidQtyRow) {
      const msg = "La cantidad ingresada debe ser un número mayor a 0.";
      setStockError(msg);
      setToastMessage(msg);
      setShowToast(true);
      return;
    }

    const newRowsToSave = stockRows.filter(
      (r) => !r.isRegistered && parseFloat(r.cantidad) > 0
    );

    if (newRowsToSave.length === 0) {
      const msg = "Por favor ingresa al menos una nueva cantidad válida (> 0) para agregar.";
      setStockError(msg);
      setToastMessage(msg);
      setShowToast(true);
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);

    for (const r of newRowsToSave) {
      if (!r.fecha) {
        const msg = "La Fecha de Ingreso es obligatoria para registrar el stock.";
        setStockError(msg);
        setToastMessage(msg);
        setShowToast(true);
        return;
      }
      if (r.costo && (isNaN(parseFloat(r.costo)) || parseFloat(r.costo) < 0)) {
        const msg = "El costo unitario del lote no puede ser un valor negativo.";
        setStockError(msg);
        setToastMessage(msg);
        setShowToast(true);
        return;
      }
      const notaErr = validateTextField(r.nota, {
        label: "La nota / lote",
        required: false,
        minLength: 3,
        minLetters: 2
      });
      if (notaErr) {
        setStockError(notaErr);
        setToastMessage(notaErr);
        setShowToast(true);
        return;
      }
      if (stockProduct.ManejaCaducidad) {
        if (!r.fechaVencimiento) {
          const msg = `El producto "${stockProduct.Nombre}" maneja caducidad. Es obligatorio ingresar la Fecha de Vencimiento para cada lote.`;
          setStockError(msg);
          setToastMessage(msg);
          setShowToast(true);
          return;
        }
        if (r.fechaVencimiento < todayStr) {
          const msg = `La Fecha de Caducidad (${r.fechaVencimiento}) no puede ser anterior a la fecha actual (${todayStr}).`;
          setStockError(msg);
          setToastMessage(msg);
          setShowToast(true);
          return;
        }
      }
    }

    const payload = {
      ProductoID: stockProduct.ProductoID,
      lotes: newRowsToSave.map((r) => ({
        cantidad: parseFloat(r.cantidad),
        costo: parseFloat(r.costo || 0),
        fecha: r.fecha,
        FechaVencimiento: r.fechaVencimiento || null,
        nota: (r.nota || "").trim() || "Stock de apertura"
      }))
    };

    createLots(payload)
      .then(() => {
        const totalCant = newRowsToSave.reduce((s, r) => s + parseFloat(r.cantidad), 0);
        setToastMessage(`¡Ingreso de stock (${totalCant} unidades) registrado con éxito!`);
        setShowToast(true);
        playSuccessSound();
        setIsStockModalOpen(false);
        fetchAllProducts();
      })
      .catch((err) => {
        console.error("Error al guardar lotes:", err);
        const msg = err.response?.data?.message || "Error al registrar los lotes de stock en la base de datos.";
        setStockError(msg);
        setToastMessage(msg);
        setShowToast(true);
      });
  };

  // Filtro local
  const filteredProducts = products.filter((product) => {
    const name = product.Nombre ? product.Nombre.toLowerCase() : "";
    const code = product.CodigoBarras ? product.CodigoBarras.toLowerCase() : "";
    const brand = product.Marca ? product.Marca.Nombre.toLowerCase() : "";
    const query = searchTerm.toLowerCase();
    return name.includes(query) || code.includes(query) || brand.includes(query);
  });

  const totalItems = filteredProducts.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentPageProducts = filteredProducts.slice(startIndex, endIndex);

  // Generar números de página con ventana inteligente si hay muchas páginas
  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="bg-[#0c0e12] text-zinc-100 min-h-screen font-sans flex w-full max-w-full overflow-x-hidden" onClick={() => setOpenMenuId(null)}>
      <Sidebar activeItem={activeMenu} />

      <main className={`flex-1 min-w-0 w-full overflow-x-hidden transition-[margin-left] duration-220 ease-out-expo ml-0 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'} min-h-screen bg-[#0c0e12] flex flex-col`}>
        <Topbar />

        <div className="p-6 md:p-8 max-w-[1920px] w-full min-w-0 mx-auto space-y-6 flex-1">
          {/* Encabezado */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-100" style={{ textWrap: 'balance' }}>
                Gestión de Productos
              </h1>
              <p className="text-zinc-400 text-sm mt-1">Administra el catálogo general, precios y stock de existencias.</p>
            </div>
            <Link
              to="/productReg"
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl shadow-sm transition-colors duration-150 btn-press active:scale-[0.97] text-sm"
            >
              <svg className="w-4 h-4 stroke-[2.5]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Añadir Producto</span>
            </Link>
          </div>

          {/* Controles de Búsqueda y Paginación */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-400">
              <span>Mostrar</span>
              <select
                value={itemsPerPage}
                onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                className="bg-[#0c0e12] border border-zinc-800 focus:border-amber-500/60 rounded-xl px-3 py-2 text-zinc-100 text-xs font-bold font-mono tabular-nums outline-none cursor-pointer transition-colors duration-150"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>entradas</span>
            </div>

            <div className="relative w-full sm:max-w-md">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                placeholder="Buscar por producto, marca o código..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full pl-10 pr-9 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-xl focus:border-amber-500/60 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition-colors duration-150"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => { setSearchTerm(""); setCurrentPage(1); }}
                  title="Limpiar búsqueda"
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-500 hover:text-zinc-200 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Tabla de Productos */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl w-full min-w-0">
            <div className="w-full overflow-x-auto">
              <table className="w-full lg:table-fixed text-xs text-left text-zinc-300">
                <thead className="uppercase bg-[#0c0e12] text-zinc-400 border-b border-zinc-800/80 text-[11px] tracking-wider">
                  <tr>
                    <th className="px-3 py-3.5 font-bold text-center w-[56px]">Foto</th>
                    <th className="px-3 py-3.5 font-bold w-[108px]">Acción</th>
                    <th className="px-3 py-3.5 font-bold w-[115px]">SKU / Código</th>
                    <th className="px-3 py-3.5 font-bold w-[22%]">Producto</th>
                    <th className="px-3 py-3.5 font-bold w-[15%]">Ubicación</th>
                    <th className="px-3 py-3.5 font-bold w-[110px]">Precio Compra</th>
                    <th className="px-3 py-3.5 font-bold w-[115px]">Precio Venta</th>
                    <th className="px-3 py-3.5 font-bold w-[165px]">Stock Actual</th>
                    <th className="px-3 py-3.5 font-bold w-[12%]">Categoría</th>
                    <th className="px-3 py-3.5 font-bold w-[10%]">Marca</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {currentPageProducts.length > 0 ? (
                    currentPageProducts.map((p) => {
                      const stockVal = p.Stock || 0;
                      const minLote = p.LoteMinimo || 5;
                      const isLow = stockVal > 0 && stockVal <= minLote;
                      const isOut = stockVal <= 0;
                      const ubicacionTexto = p.Ubicacion
                        ? `${p.Ubicacion.Almacen ? `[${p.Ubicacion.Almacen.Nombre}] ` : ""}${p.Ubicacion.Descripcion || ""}`
                        : "Sin asignar";
                      const categoriaTexto = p.Categoria
                        ? p.Categoria.Nombre
                        : p.Categorium
                        ? p.Categorium.Nombre
                        : "S/C";
                      const marcaTexto = p.Marca ? p.Marca.Nombre : "S/M";

                      return (
                        <tr key={p.ProductoID} className="hover:bg-zinc-800/30 transition-colors duration-100">
                          {/* Miniatura de Imagen */}
                          <td className="px-3 py-3 text-center whitespace-nowrap">
                            {p.Imagen ? (
                              <img src={p.Imagen} alt={p.Nombre} className="w-9 h-9 object-cover rounded-lg mx-auto border border-zinc-800" />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-[#0c0e12] border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto">
                                <svg className="w-4 h-4 opacity-50" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                              </div>
                            )}
                          </td>

                          {/* Botón de Acción Desplegable */}
                          <td className="px-3 py-3 relative whitespace-nowrap">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(openMenuId === p.ProductoID ? null : p.ProductoID);
                              }}
                              className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/25 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors duration-150 btn-press active:scale-[0.97]"
                            >
                              <span>Acciones</span>
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>

                            {openMenuId === p.ProductoID && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute left-3 top-12 z-50 bg-[#12151c] border border-zinc-800/80 rounded-xl shadow-2xl py-2 w-64 animate-dropdown-in origin-top-left text-xs"
                              >
                                <button
                                  onClick={() => openDetailModal(p)}
                                  className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 text-zinc-200 font-semibold flex items-center gap-2.5 transition-colors duration-150"
                                >
                                  <svg className="w-4 h-4 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                  </svg>
                                  <span>Ver Ficha Técnica</span>
                                </button>

                                <Link
                                  to={`/productEdit/${p.ProductoID}`}
                                  className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 text-zinc-200 font-semibold flex items-center gap-2.5 transition-colors duration-150"
                                >
                                  <svg className="w-4 h-4 text-amber-400 inline-block" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                  <span>Editar</span>
                                </Link>

                                <button
                                  onClick={() => openDeleteModal(p)}
                                  className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 text-red-400 font-semibold flex items-center gap-2.5 transition-colors duration-150"
                                >
                                  <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                  <span>Borrar</span>
                                </button>

                                <hr className="border-zinc-800/80 my-1" />

                                <button
                                  onClick={() => openStockModal(p)}
                                  className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 text-amber-400 font-semibold flex items-center gap-2.5 transition-colors duration-150"
                                >
                                  <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                  </svg>
                                  <span>Agregar o editar el stock de apertura</span>
                                </button>

                                <button
                                  onClick={() => openAdjustModal(p)}
                                  disabled={(p.Stock || 0) <= 0}
                                  className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 text-rose-400 font-semibold flex items-center gap-2.5 transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <span className="w-4 h-4 shrink-0" />
                                  <span>Registrar baja</span>
                                </button>

                                <button
                                  onClick={() => openHistoryModal(p)}
                                  className="w-full text-left px-4 py-2 hover:bg-zinc-800/70 text-zinc-300 font-semibold flex items-center gap-2.5 transition-colors duration-150"
                                >
                                  <svg className="w-4 h-4 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                  <span>Historial de existencias de productos</span>
                                </button>
                              </div>
                            )}
                          </td>

                          {/* SKU */}
                          <td className="px-3 py-3 font-mono tabular-nums truncate" title={p.CodigoBarras || "S/N"}>
                            {p.CodigoBarras ? (
                              <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-400 font-semibold">
                                {p.CodigoBarras}
                              </span>
                            ) : (
                              <span className="text-zinc-600 italic font-sans">S/N</span>
                            )}
                          </td>

                          {/* Nombre Producto */}
                          <td className="px-3 py-3 font-bold text-zinc-100 truncate" title={p.Nombre}>
                            {p.Nombre}
                          </td>

                          {/* Ubicación */}
                          <td className="px-3 py-3 text-zinc-300 truncate" title={ubicacionTexto}>
                            {p.Ubicacion ? (
                              <span className="text-zinc-200 font-semibold">
                                {p.Ubicacion.Almacen ? `[${p.Ubicacion.Almacen.Nombre}] ` : ""}
                                {p.Ubicacion.Descripcion}
                              </span>
                            ) : (
                              <span className="text-zinc-600 italic">Sin asignar</span>
                            )}
                          </td>

                          {/* Precio Compra */}
                          <td className="px-3 py-3 text-zinc-300 font-mono tabular-nums font-semibold whitespace-nowrap">
                            Bs. {p.PrecioCompra ? parseFloat(p.PrecioCompra).toFixed(2) : "0.00"}
                          </td>

                          {/* Precio Venta */}
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className="text-amber-400 font-bold font-mono tabular-nums">
                              Bs. {p.PrecioVenta ? parseFloat(p.PrecioVenta).toFixed(2) : (p.Precio ? parseFloat(p.Precio).toFixed(2) : "0.00")}
                            </span>
                          </td>

                          {/* Stock Actual */}
                          <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums font-bold">
                            {isOut ? (
                              <span className="inline-flex items-center text-red-400 bg-red-500/10 px-2.5 py-1 rounded-lg border border-red-500/25 text-[11px]">
                                Agotado (0)
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/25 text-[11px]">
                                {stockVal} {p.Unidad ? p.Unidad.Nombre : ""} · Bajo
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/25">
                                {stockVal} {p.Unidad ? p.Unidad.Nombre : ""}
                              </span>
                            )}
                          </td>

                          {/* Categoría */}
                          <td className="px-3 py-3 text-zinc-300 truncate font-semibold" title={categoriaTexto}>
                            {p.Categoria ? p.Categoria.Nombre : (p.Categorium ? p.Categorium.Nombre : <span className="text-zinc-600 italic">S/C</span>)}
                          </td>

                          {/* Marca */}
                          <td className="px-3 py-3 text-zinc-300 truncate font-semibold" title={marcaTexto}>
                            {p.Marca ? p.Marca.Nombre : <span className="text-zinc-600 italic">S/M</span>}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="10" className="px-6 py-12 text-center text-zinc-500 text-sm font-medium">
                        No se encontraron productos registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginador */}
            <div className="px-6 py-4 bg-[#0c0e12] border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs font-bold text-zinc-400">
                Mostrando <span className="text-amber-400 font-mono tabular-nums">{totalItems > 0 ? startIndex + 1 : 0}</span> a <span className="text-amber-400 font-mono tabular-nums">{endIndex}</span> de <span className="font-mono tabular-nums text-zinc-200">{totalItems}</span> entradas
              </div>
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-[#12151c] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition-colors duration-150 btn-press active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none"
                >
                  Anterior
                </button>

                {getPageNumbers().map((pageNum, idx) =>
                  pageNum === "..." ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-2 py-1.5 text-zinc-500 font-mono text-xs select-none"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`min-w-[32px] h-8 px-2.5 rounded-xl text-xs font-mono tabular-nums transition-colors duration-150 btn-press active:scale-[0.97] ${
                        currentPage === pageNum
                          ? "bg-amber-500 text-zinc-950 font-extrabold shadow-sm"
                          : "bg-[#12151c] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-semibold"
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                )}

                <button
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages || totalItems === 0}
                  className="px-3 py-1.5 bg-[#12151c] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition-colors duration-150 btn-press active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Modal Ver Ficha de Producto */}
      {isDetailModalOpen && detailProduct && (
        <div className="bg-black/75 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-modal-in">
            <div className="flex justify-between items-center border-b border-zinc-800/80 pb-3">
              <h3 className="text-lg font-bold text-zinc-100">Ficha Técnica del Producto</h3>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1 rounded-lg transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex gap-4 items-center">
              {detailProduct.Imagen ? (
                <img src={detailProduct.Imagen} alt={detailProduct.Nombre} className="w-20 h-20 object-cover rounded-xl border border-zinc-800" />
              ) : (
                <div className="w-20 h-20 bg-[#0c0e12] border border-zinc-800 rounded-xl flex items-center justify-center text-zinc-500">
                  <svg className="w-8 h-8 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
              <div>
                <h4 className="text-base font-extrabold text-zinc-100">{detailProduct.Nombre}</h4>
                <p className="text-xs text-zinc-400 mt-1">
                  SKU: <span className="font-mono tabular-nums text-amber-400 font-semibold">{detailProduct.CodigoBarras || "Sin código"}</span>
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Tipo Código: <span className="font-mono tabular-nums text-zinc-200">{detailProduct.TipoCodigoBarras || "Code 128"}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#0c0e12] p-4 rounded-xl border border-zinc-800/80">
              <div><span className="text-zinc-400 font-bold block">Categoría:</span> <span className="text-zinc-200 font-semibold">{detailProduct.Categoria?.Nombre || detailProduct.Categorium?.Nombre || "N/A"}</span></div>
              <div><span className="text-zinc-400 font-bold block">Marca:</span> <span className="text-zinc-200 font-semibold">{detailProduct.Marca?.Nombre || "N/A"}</span></div>
              <div><span className="text-zinc-400 font-bold block">Unidad de Medida:</span> <span className="text-zinc-200 font-semibold">{detailProduct.Unidad?.Nombre || "N/A"}</span></div>
              <div><span className="text-zinc-400 font-bold block">Ubicación:</span> <span className="text-amber-400 font-semibold">{detailProduct.Ubicacion ? `${detailProduct.Ubicacion.Almacen?.Nombre || ""} - ${detailProduct.Ubicacion.Descripcion}` : "N/A"}</span></div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs bg-[#0c0e12] p-4 rounded-xl border border-zinc-800/80">
              <div><span className="text-zinc-400 font-bold block">Precio Compra (Costo):</span> <span className="text-zinc-200 font-bold font-mono tabular-nums">Bs. {detailProduct.PrecioCompra ? parseFloat(detailProduct.PrecioCompra).toFixed(2) : "0.00"}</span></div>
              <div><span className="text-zinc-400 font-bold block">Margen de Ganancia:</span> <span className="text-emerald-400 font-bold font-mono tabular-nums">{detailProduct.Margen ? `${detailProduct.Margen}%` : "N/A"}</span></div>
              <div><span className="text-zinc-400 font-bold block">Precio de Venta:</span> <span className="text-amber-400 font-extrabold text-sm font-mono tabular-nums">Bs. {detailProduct.PrecioVenta ? parseFloat(detailProduct.PrecioVenta).toFixed(2) : (detailProduct.Precio ? parseFloat(detailProduct.Precio).toFixed(2) : "0.00")}</span></div>
            </div>

            <div className="flex justify-between items-center text-xs pt-2">
              <span className="text-zinc-400 font-bold">Stock en Sistema: <span className="text-emerald-400 font-extrabold font-mono tabular-nums">{detailProduct.Stock || 0} {detailProduct.Unidad?.Nombre || ""}</span></span>
              <span className="text-zinc-400 font-bold">Alerta Stock Mínimo: <span className="text-amber-400 font-extrabold font-mono tabular-nums">{detailProduct.LoteMinimo || 5}</span></span>
            </div>

            <div className="flex justify-end pt-3 border-t border-zinc-800/80">
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Historial de Existencias de Productos (Estilo ERP Avanzado) */}
      {isHistoryModalOpen && historyProduct && (
        <div className="bg-black/75 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl max-w-6xl w-full p-6 space-y-6 shadow-2xl my-8 animate-modal-in">
            {/* Header del Modal con Selector y Ubicación */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-800/80 pb-4">
              <div>
                <h3 className="text-xl font-extrabold text-zinc-100 tracking-tight">Historial de existencias de productos</h3>
                <p className="text-xs text-amber-400 font-semibold mt-1">
                  Ubicación: {historyProduct.Ubicacion ? `${historyProduct.Ubicacion.Almacen?.Nombre || ""} (${historyProduct.Ubicacion.Descripcion})` : "Sin Ubicación Asignada"}
                </p>
              </div>

              {/* Selector Rápido de Producto */}
              <div className="flex items-center gap-3 w-full md:w-auto">
                <label className="text-xs font-bold text-zinc-400 whitespace-nowrap">Producto:</label>
                <select
                  value={historyProduct.ProductoID}
                  onChange={(e) => {
                    const selProd = products.find(p => p.ProductoID === parseInt(e.target.value));
                    if (selProd) openHistoryModal(selProd);
                  }}
                  className="bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-100 font-bold outline-none focus:border-amber-500/60 transition-colors duration-150 w-full md:w-72"
                >
                  {products.map((p) => (
                    <option key={p.ProductoID} value={p.ProductoID}>
                      {p.Nombre} ({p.CodigoBarras || `SKU-${p.ProductoID}`})
                    </option>
                  ))}
                </select>
                <button
                  onClick={closeHistoryModal}
                  className="text-zinc-400 hover:text-zinc-100 font-bold p-1.5 rounded-lg transition-colors duration-150 btn-press active:scale-[0.97]"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Tarjetas KPI de Resumen de Cantidades (3 Columnas ERP — Conectadas a Kardex real) */}
            {(() => {
              let entradasNuevosLotes = 0;
              let ajustesIngreso = 0;
              let totalVendido = 0;
              let ajustesSalida = 0;
              let bajaMerma = 0;

              productKardexHistory.forEach((mov) => {
                const tipo = String(mov.TipoMovimiento || "").toUpperCase();
                const motivo = String(mov.Motivo || "").toUpperCase();
                const ref = String(mov.DocumentoReferencia || "").toUpperCase();
                const qty = Math.abs(parseFloat(mov.Cantidad || 0));
                const sAnt = parseFloat(mov.StockAnterior || 0);
                const sNue = parseFloat(mov.StockNuevo || 0);

                if (tipo.includes("VENTA") || (tipo.includes("SALIDA") && (ref.startsWith("VNT") || ref.startsWith("FAC") || ref.startsWith("PED") || ref.startsWith("REC") || motivo.includes("VENTA")))) {
                  totalVendido += qty;
                } else if (tipo.includes("MERMA") || tipo.includes("BAJA") || tipo.includes("VENC") || motivo.includes("VENC") || motivo.includes("MERMA") || motivo.includes("DESCARTE")) {
                  bajaMerma += qty;
                } else if (tipo.includes("AJUSTE")) {
                  if (sNue >= sAnt) ajustesIngreso += qty;
                  else ajustesSalida += qty;
                } else if (tipo.includes("ENTRADA") || tipo.includes("INGRESO") || tipo.includes("LOTE")) {
                  entradasNuevosLotes += qty;
                } else if (tipo.includes("SALIDA")) {
                  ajustesSalida += qty;
                }
              });

              if (entradasNuevosLotes === 0 && productLotsHistory.length > 1) {
                entradasNuevosLotes = productLotsHistory
                  .slice(1)
                  .reduce((acc, l) => acc + parseFloat(l.Stock || 0), 0);
              }

              const stockActualReal = parseFloat(historyProduct.Stock || 0);
              const totalSalidas = totalVendido + ajustesSalida + bajaMerma;
              const stockAperturaReal = Math.max(0, stockActualReal + totalSalidas - entradasNuevosLotes - ajustesIngreso);
              const unitLabel = historyProduct.Unidad?.Nombre || "pza(s)";

              return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Columna 1: Cantidades En (Ingresos) */}
              <div className="bg-[#0c0e12] p-4 rounded-xl border border-zinc-800/80 space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 border-b border-zinc-800 pb-1.5 flex justify-between">
                  <span>Cantidades en</span>
                  <span>(Ingresos)</span>
                </h4>
                <div className="space-y-1.5 text-xs text-zinc-300">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Stock de apertura:</span>
                    <span className={`font-bold font-mono tabular-nums ${stockAperturaReal > 0 ? "text-emerald-400" : "text-zinc-400"}`}>
                      {stockAperturaReal.toFixed(2)} {unitLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Entradas nuevos lotes:</span>
                    <span className={`font-semibold font-mono tabular-nums ${entradasNuevosLotes > 0 ? "text-emerald-400 font-bold" : "text-zinc-400"}`}>
                      {entradasNuevosLotes.toFixed(2)} {unitLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Ajustes positivos / devoluciones:</span>
                    <span className={`font-semibold font-mono tabular-nums ${ajustesIngreso > 0 ? "text-emerald-400 font-bold" : "text-zinc-400"}`}>
                      {ajustesIngreso.toFixed(2)} {unitLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Columna 2: Cantidades Fuera (Salidas) */}
              <div className="bg-[#0c0e12] p-4 rounded-xl border border-zinc-800/80 space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-400 border-b border-zinc-800 pb-1.5 flex justify-between">
                  <span>Cantidades fuera</span>
                  <span>(Salidas)</span>
                </h4>
                <div className="space-y-1.5 text-xs text-zinc-300">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Total vendido:</span>
                    <span className={`font-semibold font-mono tabular-nums ${totalVendido > 0 ? "text-red-400 font-bold" : "text-zinc-400"}`}>
                      {totalVendido.toFixed(2)} {unitLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Ajustes negativos de stock:</span>
                    <span className={`font-semibold font-mono tabular-nums ${ajustesSalida > 0 ? "text-amber-400 font-bold" : "text-zinc-400"}`}>
                      {ajustesSalida.toFixed(2)} {unitLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Baja por vencimiento / merma:</span>
                    <span className={`font-semibold font-mono tabular-nums ${bajaMerma > 0 ? "text-red-400 font-bold" : "text-zinc-400"}`}>
                      {bajaMerma.toFixed(2)} {unitLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Columna 3: Totales (Stock Actual Balances) */}
              <div className="bg-[#0c0e12] p-4 rounded-xl border border-amber-500/25 flex flex-col justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-400 border-b border-zinc-800 pb-1.5">
                  Totales
                </h4>
                <div className="py-2 text-center">
                  <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wide">Stock Actual Disponible</div>
                  <div className="text-2xl font-black font-mono tabular-nums text-amber-400 mt-1">
                    {stockActualReal.toFixed(2)} <span className="text-sm text-zinc-300 font-sans font-bold">{unitLabel}</span>
                  </div>
                </div>
                <div className="text-[10px] text-zinc-500 text-center">Calculado en tiempo real</div>
              </div>
            </div>
              );
            })()}

            {/* Tabla de Movimientos y Auditoría de Inventario */}
            <div className="border border-zinc-800/80 rounded-xl overflow-x-auto bg-[#0c0e12] max-h-80 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#12151c] text-zinc-400 font-extrabold uppercase text-[10px] tracking-wider sticky top-0 border-b border-zinc-800">
                  <tr>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Stock del lote</th>
                    <th className="px-4 py-3">Stock acumulado</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Número de referencia / Nota</th>
                    <th className="px-4 py-3">Usuario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                  {productLotsHistory.length > 0 ? (
                    (() => {
                      let acumulado = 0;
                      return productLotsHistory.map((l) => {
                        const cambio = parseFloat(l.Stock || 0);
                        acumulado += cambio;

                        return (
                          <tr key={l.LoteID} className="hover:bg-zinc-800/30 transition-colors duration-100">
                            {/* Tipo de movimiento */}
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded text-[10px] font-extrabold border border-emerald-500/25">
                                Stock de Apertura
                              </span>
                            </td>

                            {/* Cambio de cantidad (Delta) */}
                            <td className="px-4 py-3 font-extrabold font-mono tabular-nums text-emerald-400">
                              +{cambio.toFixed(2)}
                            </td>

                            {/* Nueva cantidad (Running total) */}
                            <td className="px-4 py-3 font-bold font-mono tabular-nums text-zinc-100">
                              {acumulado.toFixed(2)}
                            </td>

                            {/* Fecha */}
                            <td className="px-4 py-3 text-zinc-400 font-mono tabular-nums whitespace-nowrap">
                              {l.fecha_creacion ? new Date(l.fecha_creacion).toLocaleString() : "Sin fecha"}
                            </td>

                            {/* Referencia / Nota y Vencimiento */}
                            <td className="px-4 py-3 font-medium text-zinc-300 max-w-xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span>{l.NotaLote || l.NumeroLote || "Stock de apertura"}</span>
                                {l.FechaVencimiento && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-rose-500/10 text-rose-400 border border-rose-500/25 font-mono tabular-nums font-semibold">
                                    <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    Vence: {l.FechaVencimiento.toString().slice(0, 10)}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Usuario Operador */}
                            <td className="px-4 py-3 text-zinc-300 font-semibold whitespace-nowrap">
                              OSCAR EDGAR CLAROS DAVALOS
                            </td>
                          </tr>
                        );
                      });
                    })()
                  ) : (
                    <tr>
                      <td colSpan="6" className="text-center py-6 text-zinc-500 italic">
                        No hay movimientos de existencias registrados para este producto aún.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pie del Modal */}
            <div className="flex justify-between items-center pt-2">
              <div className="text-xs text-zinc-400 font-semibold">
                Mostrando <span className="font-mono tabular-nums text-zinc-200">{productLotsHistory.length}</span> registros de movimiento
              </div>
              <button
                onClick={closeHistoryModal}
                className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                Cerrar Historial
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Añadir Stock de Apertura */}
      {isStockModalOpen && stockProduct && (
        <div className="bg-black/75 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl max-w-7xl w-full p-6 space-y-5 shadow-2xl animate-modal-in">
            {/* Header del Modal */}
            <div className="flex justify-between items-start border-b border-zinc-800/80 pb-3">
              <div>
                <h3 className="text-xl font-extrabold text-zinc-100">Añadir stock de apertura</h3>
                <p className="text-xs text-amber-400 font-semibold mt-1">
                  Ubicación: {stockProduct.Ubicacion ? `${stockProduct.Ubicacion.Almacen?.Nombre || ""} (${stockProduct.Ubicacion.Descripcion})` : "Sin Ubicación Asignada"}
                </p>
              </div>
              <button
                onClick={() => setIsStockModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1 rounded-lg transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveStock} className="space-y-4">
              {stockError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-xs font-semibold">
                  {stockError}
                </div>
              )}
              {/* Tabla ERP con Filas Dinámicas */}
              <div className="border border-zinc-800/80 rounded-xl overflow-x-auto bg-[#0c0e12]">
                <table className="w-full text-xs text-left min-w-[900px]">
                  <thead className="bg-[#12151c] border-b border-zinc-800 text-zinc-300 font-extrabold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-4 py-3 min-w-[150px]">Nombre del producto</th>
                      <th className="px-4 py-3 min-w-[140px]">Cantidad restante</th>
                      <th className="px-4 py-3 min-w-[130px]">Costo unitario</th>
                      <th className="px-4 py-3 min-w-[120px]">Subtotal</th>
                      <th className="px-4 py-3 min-w-[160px]">Fecha Ingreso</th>
                      {Boolean(stockProduct.ManejaCaducidad) && (
                        <th className="px-4 py-3 min-w-[160px]">Fecha Caducidad</th>
                      )}
                      <th className="px-4 py-3 min-w-[240px]">Nota / Lote</th>
                      <th className="px-2 py-3 text-center min-w-[70px]">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                    {stockRows.map((row, idx) => {
                      const cant = parseFloat(row.cantidad) || 0;
                      const cst = parseFloat(row.costo) || 0;
                      const subtotal = (cant * cst).toFixed(2);

                      return (
                        <tr key={row.id} className={`transition-colors duration-100 ${row.isRegistered ? 'bg-[#0c0e12]/60' : 'hover:bg-zinc-800/30'}`}>
                          {/* Nombre del Producto */}
                          <td className="px-4 py-3 font-bold text-zinc-100 max-w-[260px]">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="truncate min-w-0" title={stockProduct.Nombre}>
                                {stockProduct.Nombre}
                              </span>
                              {row.isRegistered && (
                                <span className="shrink-0 text-[9px] px-1.5 py-0.5 bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 font-extrabold rounded whitespace-nowrap">
                                  Registrado
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Cantidad + Badge de Unidad */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                placeholder="0.00"
                                value={row.cantidad}
                                disabled={row.isRegistered}
                                onKeyDown={blockNegativeNumberKeyDown}
                                onChange={(e) => handleStockRowChange(row.id, "cantidad", e.target.value)}
                                className={`w-20 border rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums font-extrabold outline-none transition-colors duration-150 ${
                                  row.isRegistered
                                    ? 'bg-[#0c0e12] border-zinc-800 text-emerald-500/80 cursor-not-allowed'
                                    : 'bg-[#12151c] border-zinc-800 text-emerald-400 focus:border-emerald-500'
                                }`}
                                required={!row.isRegistered}
                              />
                              <span className="text-[10px] font-bold text-zinc-400 bg-[#12151c] px-2 py-1 rounded border border-zinc-800">
                                {stockProduct.Unidad?.Nombre || "pza(s)"}
                              </span>
                            </div>
                          </td>

                          {/* Costo Unitario */}
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              value={row.costo}
                              disabled={row.isRegistered}
                              onKeyDown={blockNegativeNumberKeyDown}
                              onChange={(e) => handleStockRowChange(row.id, "costo", e.target.value)}
                              className={`w-24 border rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold outline-none transition-colors duration-150 ${
                                row.isRegistered
                                  ? 'bg-[#0c0e12] border-zinc-800 text-zinc-400 cursor-not-allowed'
                                  : 'bg-[#12151c] border-zinc-800 text-zinc-100 focus:border-amber-500'
                              }`}
                            />
                          </td>

                          {/* Subtotal Calculado */}
                          <td className="px-4 py-3 font-extrabold font-mono tabular-nums text-amber-400 text-sm whitespace-nowrap">
                            Bs. {subtotal}
                          </td>

                          {/* Fecha Ingreso */}
                          <td className="px-4 py-3">
                            <input
                              type="datetime-local"
                              value={row.fecha}
                              disabled={row.isRegistered}
                              required={!row.isRegistered}
                              onChange={(e) => handleStockRowChange(row.id, "fecha", e.target.value)}
                              className={`border rounded-lg px-2 py-1.5 text-xs font-mono tabular-nums outline-none w-full transition-colors duration-150 ${
                                row.isRegistered
                                  ? 'bg-[#0c0e12] border-zinc-800 text-zinc-500 cursor-not-allowed'
                                  : 'bg-[#12151c] border-zinc-800 text-zinc-300 focus:border-amber-500'
                              }`}
                            />
                          </td>

                          {/* Fecha de Caducidad / Vencimiento (Solo si el producto maneja caducidad) */}
                          {Boolean(stockProduct.ManejaCaducidad) && (
                            <td className="px-4 py-3">
                              <input
                                type="date"
                                value={row.fechaVencimiento}
                                disabled={row.isRegistered}
                                required={!row.isRegistered}
                                min={new Date().toISOString().slice(0, 10)}
                                onChange={(e) => handleStockRowChange(row.id, "fechaVencimiento", e.target.value)}
                                placeholder="YYYY-MM-DD"
                                className={`border rounded-lg px-2 py-1.5 text-xs font-mono tabular-nums outline-none w-full font-semibold transition-colors duration-150 ${
                                  row.isRegistered
                                    ? 'bg-[#0c0e12] border-zinc-800 text-zinc-500 cursor-not-allowed'
                                    : 'bg-[#12151c] border-zinc-800 text-zinc-300 focus:border-amber-500'
                                }`}
                              />
                            </td>
                          )}

                          {/* Nota / Observación */}
                          <td className="px-4 py-3">
                            <textarea
                              rows="2"
                              placeholder="Nota de apertura..."
                              value={row.nota}
                              disabled={row.isRegistered}
                              onChange={(e) => handleStockRowChange(row.id, "nota", e.target.value)}
                              className={`w-full border rounded-lg p-2 text-xs outline-none resize-y transition-colors duration-150 ${
                                row.isRegistered
                                  ? 'bg-[#0c0e12] border-zinc-800 text-zinc-400 cursor-not-allowed'
                                  : 'bg-[#12151c] border-zinc-800 text-zinc-300 focus:border-amber-500'
                              }`}
                            />
                          </td>

                          {/* Acciones: + para la última fila, ✕ para eliminar filas no guardadas */}
                          <td className="px-2 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {idx === stockRows.length - 1 && (
                                <button
                                  type="button"
                                  onClick={addStockRow}
                                  className="w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold flex items-center justify-center transition-colors duration-150 btn-press active:scale-[0.97]"
                                  title="Agregar otra fila para ingresar nuevo stock"
                                >
                                  +
                                </button>
                              )}
                              {!row.isRegistered && stockRows.filter(r => !r.isRegistered).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeStockRow(row.id)}
                                  className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-red-600 text-zinc-400 hover:text-white font-bold flex items-center justify-center transition-colors duration-150 btn-press active:scale-[0.97] text-xs"
                                  title="Quitar este renglón nuevo"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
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

                {/* Importe Total en el Pie de la Tabla */}
                <div className="bg-[#12151c] border-t border-zinc-800 px-6 py-3 flex justify-center items-center">
                  <span className="text-xs font-extrabold text-zinc-300">
                    Importe total:{" "}
                    <span className="text-emerald-400 font-mono tabular-nums text-sm ml-2">
                      Bs.{" "}
                      {stockRows
                        .reduce((sum, r) => sum + (parseFloat(r.cantidad) || 0) * (parseFloat(r.costo) || 0), 0)
                        .toFixed(2)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Botones de Acción al Pie del Modal */}
              <div className="flex justify-end gap-3 pt-3 border-t border-zinc-800/80">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setIsStockModalOpen(false)}
                  className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
                >
                  Cerrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Borrado */}
      {isDeleteModalOpen && (
        <div className="bg-black/75 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-modal-in">
            <h3 className="text-lg font-bold text-zinc-100">¿Confirmar Eliminación?</h3>
            <p className="text-sm text-zinc-300">
              ¿Deseas eliminar el producto <span className="font-bold text-zinc-100">"{productToDelete?.Nombre}"</span>?
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Registrar Baja / Merma (Daño, Rotura, Vencimiento o Ajuste) */}
      {isAdjustModalOpen && adjustProduct && (
        <div className="bg-black/75 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-modal-in">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-800/80 pb-3.5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-100">Registrar Baja / Merma</h3>
                  <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1" title={adjustProduct.Nombre}>
                    {adjustProduct.Nombre}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAdjustModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1 rounded-lg transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0c0e12] border border-zinc-800/80 rounded-xl text-xs">
              <span className="text-zinc-400 font-semibold">Stock actual disponible:</span>
              <span className="font-mono tabular-nums font-extrabold text-amber-400">
                {adjustProduct.Stock || 0} {adjustProduct.Unidad?.Nombre || "unid."}
              </span>
            </div>

            {adjustError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold rounded-xl">
                {adjustError}
              </div>
            )}

            <form onSubmit={handleSaveAdjust} className="space-y-4 text-xs">
              <div>
                <label className="block mb-1.5 font-bold text-zinc-300">Tipo de salida</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-xl text-zinc-100 font-semibold outline-none focus:border-amber-500/60"
                >
                  <option value="MERMA_DANO">Baja por daño / rotura en tienda</option>
                  <option value="AJUSTE_SALIDA">Ajuste de inventario (faltante físico)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1.5 font-bold text-zinc-300">
                  Lote afectado <span className="text-amber-400">*</span>
                </label>
                <select
                  value={adjustLoteId}
                  onChange={(e) => {
                    setAdjustLoteId(e.target.value);
                    const lotObj = adjustLots.find((l) => String(l.LoteID) === e.target.value);
                    if (lotObj && parseInt(adjustQty, 10) > (lotObj.Stock || 0)) {
                      setAdjustQty(String(lotObj.Stock || 1));
                    }
                  }}
                  className="w-full px-3 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-xl text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60"
                  required
                >
                  {adjustLots.length === 0 ? (
                    <option value="">Sin lotes con stock disponible</option>
                  ) : (
                    adjustLots.map((l) => (
                      <option key={l.LoteID} value={String(l.LoteID)}>
                        Lote #{l.LoteID} — {l.Stock} {adjustProduct.Unidad?.Nombre || "unid."} {l.FechaVencimiento ? `(Vence: ${l.FechaVencimiento})` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-zinc-300">
                    Cantidad a dar de baja <span className="text-amber-400">*</span>
                  </label>
                  {adjustLoteId && (
                    <span className="text-[11px] font-mono tabular-nums text-amber-400 font-semibold">
                      Máx. del lote: {adjustLots.find((l) => String(l.LoteID) === String(adjustLoteId))?.Stock || 0} {adjustProduct.Unidad?.Nombre || "unid."}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  max={adjustLots.find((l) => String(l.LoteID) === String(adjustLoteId))?.Stock || 1}
                  step="1"
                  value={adjustQty}
                  onKeyDown={blockNegativeNumberKeyDown}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-xl text-zinc-100 font-mono tabular-nums font-bold outline-none focus:border-amber-500/60"
                  required
                />
              </div>

              <div>
                <label className="block mb-1.5 font-bold text-zinc-300">
                  Motivo / Observación <span className="text-amber-400">*</span>
                </label>
                <textarea
                  rows="2"
                  placeholder="Ej. 3 palas con mango roto durante descarga en almacén..."
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0c0e12] border border-zinc-800 rounded-xl text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/60 resize-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-zinc-800/80">
                <button
                  type="button"
                  disabled={isSavingAdjust}
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdjust}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs transition-colors duration-150 btn-press active:scale-[0.97] disabled:opacity-50"
                >
                  {isSavingAdjust ? "Registrando..." : "Confirmar Baja"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification flotante en la esquina superior derecha */}
      {showToast && (
        <div className="fixed top-20 right-8 z-50 max-w-sm w-full bg-[#12151c] border border-emerald-500/30 rounded-2xl shadow-2xl p-4 flex items-center gap-3 animate-toast-in">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <h4 className="text-xs font-bold text-emerald-400">Operación Exitosa</h4>
            <p className="text-sm font-semibold text-zinc-100 mt-0.5">{toastMessage}</p>
          </div>
          <button
            onClick={() => setShowToast(false)}
            className="text-zinc-400 hover:text-zinc-100 p-1 rounded-lg transition-colors duration-150 btn-press active:scale-[0.97] outline-none"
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

export default ProductView;
