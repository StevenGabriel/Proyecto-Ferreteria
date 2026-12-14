import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../../components/sidebar/sidebar';
import Topbar from '../../components/topbar/topbar';
import { useSidebar } from '../../context/SidebarContext';
import { getProducts, getCriticalStock, getExpiringLots, getSalesPerformanceReport, recordInventoryAdjustment } from '../../services/api';
import PredictiveReportsTab from './PredictiveReportsTab';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function Home() {
  const { isCollapsed } = useSidebar();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const chartContainerRef = useRef(null);
  const [mainTab, setMainTab] = useState('DASHBOARD'); // 'DASHBOARD' | 'PREDICTIVE'

  const isAdmin = useMemo(() => {
    try {
      const saved = localStorage.getItem('cyc_user_session');
      if (!saved) return true;
      const u = JSON.parse(saved);
      const r = String(u?.Rol || '').toLowerCase();
      return r === 'administrador' || r === 'admin';
    } catch {
      return false;
    }
  }, []);

  const handlePointHover = (e, index) => {
    setHoveredIndex(index);
    if (chartContainerRef.current) {
      const containerRect = chartContainerRef.current.getBoundingClientRect();
      const circleRect = e.currentTarget.getBoundingClientRect();
      setTooltipPos({
        x: circleRect.left - containerRect.left + circleRect.width / 2,
        y: circleRect.top - containerRect.top + circleRect.height / 2
      });
    }
  };

  // Datos reales de ventas desde la BD
  const [salesKPIs, setSalesKPIs] = useState({
    totalRevenue: 0,
    totalTransactions: 0,
    grossProfit: 0,
    netMarginPercent: 0,
    averageTicket: 0,
    totalUnitsSold: 0
  });
  const [salesTimeline, setSalesTimeline] = useState([]);
  const [salesLog, setSalesLog] = useState([]);
  const [loadingSales, setLoadingSales] = useState(true);

  // Filtro por fecha interactivo para desempeño de ventas
  const [dateFilterPreset, setDateFilterPreset] = useState('30d');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [activeDateLabel, setActiveDateLabel] = useState('Últimos 30 días');
  const [isDateFilterOpen, setIsDateFilterOpen] = useState(false);
  const dateFilterRef = useRef(null);

  const formatDateToISO = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getPresetRange = (preset) => {
    const now = new Date();
    const todayStr = formatDateToISO(now);
    if (preset === 'today') {
      return { start: todayStr, end: todayStr, label: 'Hoy' };
    }
    if (preset === '7d') {
      const d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { start: formatDateToISO(d), end: todayStr, label: 'Últimos 7 días' };
    }
    if (preset === '30d') {
      const d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { start: formatDateToISO(d), end: todayStr, label: 'Últimos 30 días' };
    }
    if (preset === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: formatDateToISO(firstDay), end: todayStr, label: 'Este mes' };
    }
    if (preset === '60d') {
      const d = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
      return { start: formatDateToISO(d), end: todayStr, label: 'Últimos 60 días' };
    }
    return { start: '2020-01-01', end: todayStr, label: 'Historial completo' };
  };

  const loadSalesData = (start, end) => {
    setLoadingSales(true);
    const params = { period: 'daily' };
    if (start) params.startDate = start;
    if (end) params.endDate = end;

    getSalesPerformanceReport(params)
      .then((data) => {
        if (data?.kpis) {
          setSalesKPIs(data.kpis);
        }
        if (Array.isArray(data?.timeline)) {
          setSalesTimeline(data.timeline);
        }
        setSalesLog(Array.isArray(data?.salesLog) ? data.salesLog : []);
      })
      .catch((err) => console.warn('Error al consultar desempeño de ventas:', err))
      .finally(() => setLoadingSales(false));
  };

  const handleSelectPreset = (presetKey) => {
    setDateFilterPreset(presetKey);
    const range = getPresetRange(presetKey);
    setActiveDateLabel(range.label);
    loadSalesData(range.start, range.end);
    setIsDateFilterOpen(false);
  };

  const handleApplyCustomDate = () => {
    if (!customStartDate && !customEndDate) return;
    setDateFilterPreset('custom');
    const label = `${customStartDate || '...'} al ${customEndDate || 'Hoy'}`;
    setActiveDateLabel(label);
    loadSalesData(customStartDate, customEndDate);
    setIsDateFilterOpen(false);
  };

  const handleResetFilter = () => {
    const range = getPresetRange('30d');
    setDateFilterPreset('30d');
    setCustomStartDate('');
    setCustomEndDate('');
    setActiveDateLabel(range.label);
    loadSalesData(range.start, range.end);
    setIsDateFilterOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dateFilterRef.current && !dateFilterRef.current.contains(event.target)) {
        setIsDateFilterOpen(false);
      }
    };
    if (isDateFilterOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDateFilterOpen]);

  // Obtener usuario autenticado
  const [currentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cyc_user_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const userName = currentUser?.Nombre?.toUpperCase() || (currentUser ? 'OPERADOR' : '');

  // 1. Alertas de stock reales (Stock <= Stock Mínimo o Agotados)
  const [criticalProducts, setCriticalProducts] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [tableSearch, setTableSearch] = useState('');
  const [stockCurrentPage, setStockCurrentPage] = useState(1);
  const [stockItemsPerPage, setStockItemsPerPage] = useState(10);

  // 2. Alertas de caducidad de lotes (FEFO)
  const [expiringLots, setExpiringLots] = useState([]);
  const [loadingExpiring, setLoadingExpiring] = useState(true);
  const [expiringSearch, setExpiringSearch] = useState('');
  const [expiringFilter, setExpiringFilter] = useState('ALL');
  const [expiringCurrentPage, setExpiringCurrentPage] = useState(1);
  const [expiringItemsPerPage, setExpiringItemsPerPage] = useState(10);

  // Lotes vencidos descartados manualmente por el usuario
  const [dismissedExpiredLots, setDismissedExpiredLots] = useState(() => {
    try {
      const saved = localStorage.getItem('cyc_dismissed_expired_lots');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [homeToast, setHomeToast] = useState(null);

  const handleDismissExpiredLot = async (e, lot) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAdmin) return;
    const loteId = typeof lot === 'object' ? lot.LoteID : lot;
    const stockNum = typeof lot === 'object' ? parseInt(lot.Stock || 0) : 0;
    const prodId = typeof lot === 'object' ? lot.ProductoID : null;
    const prodName = typeof lot === 'object' ? (lot.ProductoNombre || lot.Producto?.Nombre || `Lote #${loteId}`) : `Lote #${loteId}`;

    let responsable = 'Administrador';
    try {
      const saved = localStorage.getItem('cyc_user_session');
      if (saved) {
        const u = JSON.parse(saved);
        if (u?.Nombre) responsable = u.Nombre;
      }
    } catch {}

    try {
      if (prodId && stockNum > 0) {
        await recordInventoryAdjustment({
          ProductoID: prodId,
          LoteID: loteId,
          tipoAjuste: 'BAJA_VENCIMIENTO',
          cantidad: stockNum,
          motivo: 'Baja por vencimiento / descarte de lote caducado',
          documentoReferencia: `BAJA-LOTE-${loteId}`,
          usuarioResponsable: responsable
        });
      }
      setDismissedExpiredLots((prev) => {
        const next = [...new Set([...prev, loteId])];
        try {
          localStorage.setItem('cyc_dismissed_expired_lots', JSON.stringify(next));
        } catch {}
        return next;
      });
      setHomeToast({
        type: 'success',
        text: `Lote #${loteId} de "${prodName}" descartado y registrado como baja por vencimiento en el Kardex (-${stockNum} unid.).`
      });
      setTimeout(() => setHomeToast(null), 5000);
    } catch (err) {
      console.error('Error al dar de baja el lote vencido:', err);
      setHomeToast({
        type: 'error',
        text: err?.response?.data?.message || 'No se pudo registrar la baja por vencimiento del lote.'
      });
      setTimeout(() => setHomeToast(null), 5000);
    }
  };

  useEffect(() => {
    setLoadingAlerts(true);
    setLoadingExpiring(true);

    const initRange = getPresetRange('30d');
    loadSalesData(initRange.start, initRange.end);

    getProducts()
      .then((data) => {
        const items = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
        const lowStock = items.filter((p) => {
          const stock = parseInt(p.Stock || 0);
          const min = parseInt(p.LoteMinimo || 5);
          return stock <= min;
        });
        setCriticalProducts(lowStock);
      })
      .catch((err) => console.error('Error al consultar productos:', err))
      .finally(() => setLoadingAlerts(false));

    getExpiringLots('ALL')
      .then((data) => {
        setExpiringLots(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.warn('Error al consultar lotes con vencimiento:', err))
      .finally(() => setLoadingExpiring(false));
  }, []);

  // Dimensiones y cálculo dinámico del gráfico SVG de ventas reales
  const chartWidth = 1100;
  const chartHeight = 320;
  const padLeft = 60;
  const padRight = 30;
  const padTop = 25;
  const padBottom = 40;

  const handleExportSalesReportPDF = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(0, 0, 0);
    doc.text('FERRETERÍA CASA Y CONSTRUCCIÓN', pageWidth / 2, 18, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    doc.text('INFORME COMERCIAL DE VENTAS', pageWidth / 2, 23, { align: 'center' });

    doc.setFontSize(9);
    doc.setTextColor(30, 30, 30);
    doc.text(`Período seleccionado: ${activeDateLabel}`, margin, 33);
    doc.text(`Fecha de emisión: ${new Date().toLocaleString('es-BO')}`, pageWidth - margin, 33, { align: 'right' });

    const annulledCount = salesLog.filter((s) => s.estado === 'ANULADA').length;

    autoTable(doc, {
      startY: 39,
      margin: { left: margin, right: margin },
      head: [['INDICADOR DEL PERÍODO', 'VALOR']],
      body: [
        ['Ventas Totales Válidas (Bs.)', `Bs. ${parseFloat(salesKPIs.totalRevenue || 0).toFixed(2)}`],
        ['Transacciones Válidas', `${salesKPIs.totalTransactions || 0} ventas`],
        ['Ventas Anuladas en el Período', `${annulledCount} anuladas`],
        ['Ticket Promedio (Bs.)', `Bs. ${parseFloat(salesKPIs.averageTicket || 0).toFixed(2)}`],
        ['Margen Bruto Promedio', `${parseFloat(salesKPIs.netMarginPercent || salesKPIs.profitMarginPct || 0).toFixed(2)}%`]
      ],
      theme: 'grid',
      headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold', cellWidth: 48 } }
    });

    // Sección 2: Detalle completo de transacciones (orden cronológico: mañana a noche)
    const detailRows = [...salesLog]
      .sort((a, b) => (a.VentaID || 0) - (b.VentaID || 0))
      .map((s) => [
      `#${s.VentaID}`,
      s.fechaHora || '-',
      s.vendedor || 'Operador',
      s.productos || '-',
      s.estado === 'ANULADA' ? 'ANULADA' : 'VÁLIDA',
      `Bs. ${parseFloat(s.total || 0).toFixed(2)}`
    ]);

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      margin: { left: margin, right: margin },
      head: [['NRO.', 'FECHA / HORA', 'VENDEDOR', 'PRODUCTOS (CANT. × NOMBRE)', 'ESTADO', 'TOTAL']],
      body: detailRows.length > 0 ? detailRows : [['-', '-', '-', 'Sin transacciones registradas en este período', '-', 'Bs. 0.00']],
      theme: 'grid',
      headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
      bodyStyles: { fontSize: 7, cellPadding: 1.8 },
      columnStyles: {
        0: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 26, halign: 'center' },
        2: { cellWidth: 28 },
        3: { cellWidth: 'auto' },
        4: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 22, halign: 'right', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          if (data.cell.raw === 'ANULADA') {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [185, 28, 28];
          } else if (data.cell.raw === 'VÁLIDA') {
            data.cell.styles.fillColor = [209, 250, 229];
            data.cell.styles.textColor = [4, 120, 87];
          }
        }
      }
    });

    const safeLabel = String(activeDateLabel || 'periodo').replace(/[^a-zA-Z0-9_-]+/g, '_');
    doc.save(`Informe_Ventas_${safeLabel}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const validTimeline = salesTimeline.length > 0 ? salesTimeline : [
    { periodKey: 'Inicio', totalRevenue: 0, ordersCount: 0 },
    { periodKey: 'Hoy', totalRevenue: 0, ordersCount: 0 }
  ];

  const maxRevenueVal = Math.max(...validTimeline.map(d => d.totalRevenue || 0), 1000);
  const chartPlotW = chartWidth - padLeft - padRight;
  const chartPlotH = chartHeight - padTop - padBottom;

  const points = validTimeline.map((d, index) => {
    const x = padLeft + (index * chartPlotW) / (validTimeline.length - 1 || 1);
    const y = padTop + chartPlotH - ((d.totalRevenue || 0) * chartPlotH) / maxRevenueVal;
    return {
      x,
      y,
      date: d.periodKey,
      val: d.totalRevenue || 0,
      orders: d.ordersCount || 0,
      units: d.unitsSold || 0,
      desc: `${d.ordersCount || 0} tickets • ${d.unitsSold || 0} unidades`
    };
  });

  const pathD = points.reduce((acc, p, index, arr) => {
    if (index === 0) return `M ${p.x} ${p.y}`;
    const prev = arr[index - 1];
    const cpX1 = prev.x + (p.x - prev.x) / 2;
    const cpY1 = prev.y;
    const cpX2 = prev.x + (p.x - prev.x) / 2;
    const cpY2 = p.y;
    return `${acc} C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p.x} ${p.y}`;
  }, '');

  const areaPathD = points.length > 0
    ? `${pathD} L ${points[points.length - 1].x} ${padTop + chartPlotH} L ${points[0].x} ${padTop + chartPlotH} Z`
    : '';

  const filteredProducts = criticalProducts.filter((p) => {
    const text = `${p.Nombre} ${p.Codigo || ''} ${p.CodigoBarras || ''} ${p.Marca?.Nombre || ''}`.toLowerCase();
    return text.includes(tableSearch.toLowerCase());
  });

  const filteredExpiringLots = useMemo(() => {
    return expiringLots.filter((lot) => {
      // 1. Auto-desaparición tras 7 días de vencido
      if (lot.status === 'EXPIRED' && lot.daysRemaining !== undefined && lot.daysRemaining < -7) {
        return false;
      }

      // 2. Lotes descartados manualmente por el usuario
      if (dismissedExpiredLots.includes(lot.LoteID)) {
        return false;
      }

      const text = `${lot.ProductoNombre || ''} ${lot.CodigoBarras || ''} ${lot.NotaLote || ''} ${lot.Marca || ''}`.toLowerCase();
      const matchSearch = !expiringSearch || text.includes(expiringSearch.toLowerCase());
      if (!matchSearch) return false;

      if (expiringFilter === 'EXPIRED') return lot.status === 'EXPIRED';
      if (expiringFilter === 'EXPIRING_SOON') return lot.status === 'EXPIRING_SOON';
      if (expiringFilter === 'WARNING') return lot.status === 'WARNING';
      if (expiringFilter === 'OPTIMAL') return lot.status === 'OPTIMAL';
      if (expiringFilter === 'CRITICAL_ALL') return lot.status === 'EXPIRED' || lot.status === 'EXPIRING_SOON';

      return true;
    });
  }, [expiringLots, expiringSearch, expiringFilter, dismissedExpiredLots]);

  // Paginación para Alertas de Stock
  const stockTotalItems = filteredProducts.length;
  const stockTotalPages = Math.max(1, Math.ceil(stockTotalItems / stockItemsPerPage));
  const stockValidPage = Math.min(Math.max(1, stockCurrentPage), stockTotalPages);
  const stockStartIndex = (stockValidPage - 1) * stockItemsPerPage;
  const stockEndIndex = Math.min(stockStartIndex + stockItemsPerPage, stockTotalItems);
  const paginatedStockProducts = useMemo(() => {
    return filteredProducts.slice(stockStartIndex, stockEndIndex);
  }, [filteredProducts, stockStartIndex, stockEndIndex]);

  useEffect(() => {
    setStockCurrentPage(1);
  }, [tableSearch, stockItemsPerPage]);

  // Paginación para Control de Caducidad y Vencimiento de Lotes (FEFO)
  const expiringTotalItems = filteredExpiringLots.length;
  const expiringTotalPages = Math.max(1, Math.ceil(expiringTotalItems / expiringItemsPerPage));
  const expiringValidPage = Math.min(Math.max(1, expiringCurrentPage), expiringTotalPages);
  const expiringStartIndex = (expiringValidPage - 1) * expiringItemsPerPage;
  const expiringEndIndex = Math.min(expiringStartIndex + expiringItemsPerPage, expiringTotalItems);
  const paginatedExpiringLots = useMemo(() => {
    return filteredExpiringLots.slice(expiringStartIndex, expiringEndIndex);
  }, [filteredExpiringLots, expiringStartIndex, expiringEndIndex]);

  useEffect(() => {
    setExpiringCurrentPage(1);
  }, [expiringSearch, expiringFilter, expiringItemsPerPage]);

  // Generador de números de paginación con elipsis
  const getPaginationNumbers = (current, total) => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (current <= 3) return [1, 2, 3, 4, '...', total];
    if (current >= total - 2) return [1, '...', total - 3, total - 2, total - 1, total];
    return [1, '...', current - 1, current, current + 1, '...', total];
  };

  // Generación de PDF Real para Alertas de Stock
  const exportStockPdf = (mode = 'download') => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const todayStr = new Date().toLocaleDateString('es-BO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const timeStr = new Date().toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit'
    });

    // Encabezado Corporativo C&C Ferretería
    doc.setFillColor(18, 21, 28);
    doc.rect(0, 0, 210, 24, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(245, 158, 11);
    doc.text('C&C FERRETERÍA — CASA Y CONSTRUCCIÓN', 14, 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(212, 212, 216);
    doc.text('REPORTE OFICIAL DE ALERTAS DE STOCK CRÍTICO Y EXISTENCIAS MÍNIMAS', 14, 17);

    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text(`Fecha: ${todayStr} ${timeStr}`, 196, 10, { align: 'right' });
    doc.text(`Total en alerta: ${filteredProducts.length} productos`, 196, 17, { align: 'right' });

    const tableBody = filteredProducts.map((p, idx) => {
      const stock = p.Stock ?? 0;
      const minStock = p.LoteMinimo ?? 5;
      const isOut = stock <= 0;
      const statusText = isOut ? 'AGOTADO' : 'STOCK BAJO';
      const ubi = p.Ubicacion
        ? `${p.Ubicacion.Almacen ? `[${p.Ubicacion.Almacen.Nombre}] ` : ''}${p.Ubicacion.Descripcion || p.Ubicacion.Nombre || ''}`
        : 'Sin asignar';

      return [
        (idx + 1).toString(),
        (p.Nombre || '').toUpperCase(),
        p.Codigo || p.CodigoBarras || `PRD-${p.ProductoID}`,
        ubi,
        stock.toString(),
        minStock.toString(),
        statusText
      ];
    });

    autoTable(doc, {
      startY: 28,
      margin: { left: 14, right: 14, bottom: 15 },
      head: [['#', 'PRODUCTO', 'CÓDIGO / SKU', 'UBICACIÓN ALMACÉN', 'STOCK', 'MÍN.', 'ESTADO']],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [24, 28, 38],
        textColor: [245, 158, 11],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'left'
      },
      bodyStyles: {
        textColor: [30, 30, 30],
        fontSize: 7,
        rowPageBreak: 'avoid'
      },
      alternateRowStyles: {
        fillColor: [248, 249, 250]
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'left' },
        2: { halign: 'center', cellWidth: 26 },
        3: { halign: 'left', cellWidth: 36 },
        4: { halign: 'right', fontStyle: 'bold', cellWidth: 14 },
        5: { halign: 'right', cellWidth: 14 },
        6: { halign: 'center', fontStyle: 'bold', cellWidth: 24 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          if (data.cell.raw === 'AGOTADO') {
            data.cell.styles.textColor = [220, 38, 38];
          } else {
            data.cell.styles.textColor = [217, 119, 6];
          }
        }
      },
      didDrawPage: (data) => {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(7.5);
        doc.setTextColor(120, 120, 120);
        doc.text(
          `C&C Ferretería — Sistema de Control de Inventario • Página ${data.pageNumber} de ${pageCount}`,
          14,
          290
        );
      }
    });

    if (mode === 'print') {
      doc.autoPrint();
      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
      return;
    }
    const fileDate = new Date().toISOString().slice(0, 10);
    doc.save(`Alerta_Stock_Critico_${fileDate}.pdf`);
  };

  // Generación de PDF Real para Alertas de Vencimiento de Lotes
  const exportExpiringPdf = (mode = 'download') => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const todayStr = new Date().toLocaleDateString('es-BO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const timeStr = new Date().toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit'
    });

    // Encabezado Corporativo C&C Ferretería
    doc.setFillColor(18, 21, 28);
    doc.rect(0, 0, 210, 24, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(245, 158, 11);
    doc.text('C&C FERRETERÍA — CASA Y CONSTRUCCIÓN', 14, 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(212, 212, 216);
    doc.text('REPORTE OFICIAL DE CONTROL DE VENCIMIENTOS Y LOTES CADUCADOS', 14, 17);

    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text(`Fecha: ${todayStr} ${timeStr}`, 196, 10, { align: 'right' });
    doc.text(`Total en alerta: ${filteredExpiringLots.length} lotes`, 196, 17, { align: 'right' });

    const tableBody = filteredExpiringLots.map((l, idx) => {
      return [
        (idx + 1).toString(),
        (l.ProductoNombre || '').toUpperCase(),
        l.NotaLote || `LOTE-${l.LoteID}`,
        l.FechaVencimiento || '—',
        l.daysRemaining !== undefined ? `${l.daysRemaining} d` : '—',
        (l.statusLabel || '—').toUpperCase(),
        `${l.Stock} ${l.Unidad || 'UNID'}`
      ];
    });

    autoTable(doc, {
      startY: 28,
      margin: { left: 14, right: 14, bottom: 15 },
      head: [['#', 'PRODUCTO', 'LOTE #', 'FECHA VENC.', 'DÍAS REST.', 'ESTADO VENCIMIENTO', 'STOCK']],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [24, 28, 38],
        textColor: [245, 158, 11],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'left'
      },
      bodyStyles: {
        textColor: [30, 30, 30],
        fontSize: 7,
        rowPageBreak: 'avoid'
      },
      alternateRowStyles: {
        fillColor: [248, 249, 250]
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'left' },
        2: { halign: 'center', cellWidth: 26 },
        3: { halign: 'center', cellWidth: 24 },
        4: { halign: 'center', cellWidth: 20 },
        5: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
        6: { halign: 'right', fontStyle: 'bold', cellWidth: 20 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const raw = (data.cell.raw || '').toString().toLowerCase();
          if (raw.includes('vencido') || raw.includes('caducado')) {
            data.cell.styles.textColor = [220, 38, 38];
          } else if (raw.includes('próximo') || raw.includes('atención')) {
            data.cell.styles.textColor = [217, 119, 6];
          } else {
            data.cell.styles.textColor = [16, 185, 129];
          }
        }
      },
      didDrawPage: (data) => {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(7.5);
        doc.setTextColor(120, 120, 120);
        doc.text(
          `C&C Ferretería — Sistema de Control de Vencimientos • Página ${data.pageNumber} de ${pageCount}`,
          14,
          290
        );
      }
    });

    if (mode === 'print') {
      doc.autoPrint();
      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
      return;
    }
    const fileDate = new Date().toISOString().slice(0, 10);
    doc.save(`Alerta_Vencimiento_Lotes_${fileDate}.pdf`);
  };

  const handleExport = (type) => {
    if (type === 'impresion') {
      exportStockPdf('print');
    } else if (type === 'pdf') {
      exportStockPdf('download');
    } else {
      // Exportación Excel / CSV con UTF-8 BOM
      const rows = [
        ['Producto', 'Código', 'Ubicación', 'Stock Actual', 'Stock Mínimo', 'Estado'],
        ...filteredProducts.map((p) => [
          p.Nombre,
          p.Codigo || p.CodigoBarras || `PRD-${p.ProductoID}`,
          p.Ubicacion ? `${p.Ubicacion.Almacen ? `[${p.Ubicacion.Almacen.Nombre}] ` : ''}${p.Ubicacion.Descripcion || p.Ubicacion.Nombre || ''}` : 'Sin asignar',
          p.Stock ?? 0,
          p.LoteMinimo ?? 5,
          (p.Stock || 0) <= 0 ? 'Agotado' : 'Stock Bajo'
        ])
      ];
      const csvContent = '\uFEFF' + rows.map((e) => e.map(val => `"${val}"`).join(';')).join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Alerta_Stock_Ferreteria_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  const handleExportExpiring = (type) => {
    if (type === 'impresion') {
      exportExpiringPdf('print');
    } else if (type === 'pdf') {
      exportExpiringPdf('download');
    } else {
      // Exportación Excel / CSV con UTF-8 BOM
      const rows = [
        ['Producto', 'Código', 'Lote', 'Fecha Caducidad', 'Días Restantes', 'Estado', 'Stock Lote'],
        ...filteredExpiringLots.map((l) => [
          l.ProductoNombre,
          l.CodigoBarras || `PRD-${l.ProductoID}`,
          l.NotaLote || `LOTE-${l.LoteID}`,
          l.FechaVencimiento || '—',
          l.daysRemaining ?? '—',
          l.statusLabel || '—',
          `${l.Stock} ${l.Unidad || 'UNID'}`
        ])
      ];
      const csvContent = '\uFEFF' + rows.map((e) => e.map(val => `"${val}"`).join(';')).join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Alerta_Vencimiento_Lotes_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="bg-[#0c0e12] text-zinc-100 min-h-screen font-sans flex selection:bg-amber-500 selection:text-zinc-950">
      {/* Sidebar Lateral Fijo */}
      <Sidebar activeItem="inicio" />

      {/* Área del Contenido Principal */}
      <main className={`flex-1 min-w-0 transition-[margin-left] duration-220 ease-out-expo ml-0 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'} min-h-screen bg-[#0c0e12] flex flex-col overflow-x-hidden`}>
        {/* Barra Superior (Topbar) */}
        <Topbar />

        {/* Contenido Dinámico */}
        <div className="p-6 md:p-8 max-w-[1920px] w-full mx-auto space-y-6 flex-1">
          {/* Banner de Bienvenida */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100 [text-wrap:balance]">
                Panel de control {userName ? `— ${userName}` : ''}
              </h2>
              <p className="text-zinc-400 text-xs sm:text-sm mt-1">
                Estado operativo en tiempo real de caja, inventario y vencimiento de lotes.
              </p>
            </div>
            {/* Selector de Rango de Fechas Interactivo con Dropdown (solo en Panel Operativo) */}
            {mainTab === 'DASHBOARD' && (
            <div className="relative" ref={dateFilterRef}>
              <button
                type="button"
                onClick={() => setIsDateFilterOpen(!isDateFilterOpen)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border transition-colors duration-160 ease-out-expo btn-press font-semibold text-xs cursor-pointer ${
                  dateFilterPreset !== 'all'
                    ? 'bg-[#12151c] border-amber-500/50 text-amber-400 shadow-sm'
                    : 'bg-[#12151c] border-zinc-800/90 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <svg className="w-3.5 h-3.5 text-amber-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>{activeDateLabel}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                <svg
                  className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-160 ease-out-expo ${
                    isDateFilterOpen ? 'rotate-180 text-amber-400' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Popover Dropdown */}
              {isDateFilterOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#12151c] border border-zinc-800/90 rounded-2xl shadow-2xl shadow-black/80 p-4 z-50 animate-dropdown-in origin-top-right space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-800/80">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                      </svg>
                      <span className="text-xs font-bold text-zinc-100 uppercase tracking-wider">Filtrar por fecha</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetFilter}
                      className="text-[11px] text-zinc-400 hover:text-amber-400 transition-colors duration-150 cursor-pointer font-medium"
                    >
                      Restablecer
                    </button>
                  </div>

                  {/* Accesos rápidos / Presets */}
                  <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider mb-2 block">
                      Períodos predefinidos
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'today', label: 'Hoy' },
                        { id: '7d', label: 'Últimos 7 días' },
                        { id: '30d', label: 'Últimos 30 días' },
                        { id: 'month', label: 'Este mes' },
                        { id: '60d', label: 'Últimos 60 días' },
                        { id: 'all', label: 'Historial completo' }
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectPreset(p.id)}
                          className={`text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                            dateFilterPreset === p.id
                              ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm'
                              : 'bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rango Personalizado */}
                  <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
                    <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider block">
                      Rango personalizado
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] text-zinc-400 block mb-1">Desde</span>
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-amber-500/60"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block mb-1">Hasta</span>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-amber-500/60"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCustomDate}
                      disabled={!customStartDate && !customEndDate}
                      className="w-full mt-2 py-2 px-3 bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-zinc-950 font-bold text-xs rounded-xl transition-colors duration-150 btn-press cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Aplicar rango</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            )}
          </div>

          {/* Conmutador de Pestañas Principales (Dashboard Operativo vs Reportes Predictivos) */}
          <div className="flex flex-wrap bg-[#12151c] p-1 rounded-xl border border-zinc-800/90 gap-1.5 self-start">
            <button
              type="button"
              onClick={() => setMainTab('DASHBOARD')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs transition-colors duration-160 ease-out-expo btn-press cursor-pointer ${
                mainTab === 'DASHBOARD'
                  ? 'bg-amber-500 text-zinc-950 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50'
              }`}
            >
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              <span>Panel Operativo y Alertas</span>
            </button>
            {isAdmin && (
            <button
              type="button"
              onClick={() => setMainTab('PREDICTIVE')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs transition-colors duration-160 ease-out-expo btn-press cursor-pointer ${
                mainTab === 'PREDICTIVE'
                  ? 'bg-amber-500 text-zinc-950 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50'
              }`}
            >
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
              </svg>
              <span>Pronóstico de Demanda y Compras</span>
              <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold border ${
                mainTab === 'PREDICTIVE'
                  ? 'bg-zinc-950/20 text-zinc-950 border-zinc-950/30'
                  : 'bg-zinc-900 text-amber-400 border-zinc-800'
              }`}>
                SES / SMA / WMA
              </span>
            </button>
            )}
          </div>

          {isAdmin && mainTab === 'PREDICTIVE' ? (
            <PredictiveReportsTab />
          ) : (
            <>
              {/* Grilla de 4 Tarjetas de Métricas Operativas 100% Reales */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Ventas Totales */}
                <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-5 flex items-center justify-between hover:border-zinc-700 transition-colors duration-160 ease-out-expo">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-zinc-400 block">Ventas totales</span>
                    <p className="text-2xl font-mono tabular-nums font-bold text-zinc-100">
                      Bs. {salesKPIs.totalRevenue?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-[11px] text-emerald-400 font-mono tabular-nums font-semibold">
                      Margen neto: {salesKPIs.netMarginPercent ?? 0}%
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>

                {/* 2. Transacciones / Tickets */}
                <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-5 flex items-center justify-between hover:border-zinc-700 transition-colors duration-160 ease-out-expo">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-zinc-400 block">Transacciones</span>
                    <p className="text-2xl font-mono tabular-nums font-bold text-zinc-100">
                      {salesKPIs.totalTransactions ?? 0} <span className="text-xs font-sans font-normal text-zinc-400">tickets</span>
                    </p>
                    <p className="text-[11px] text-zinc-300 font-mono tabular-nums font-medium">
                      Ticket prom.: Bs. {salesKPIs.averageTicket?.toFixed(2) ?? '0.00'}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-zinc-800/70 border border-zinc-700/80 flex items-center justify-center text-zinc-300 shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                </div>

                {/* 3. Alertas de Stock Bajo */}
                <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-5 flex items-center justify-between hover:border-amber-500/30 transition-colors duration-160 ease-out-expo">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-zinc-400 block">Alertas de stock</span>
                    <p className="text-2xl font-mono tabular-nums font-bold text-amber-400">
                      {criticalProducts.length} <span className="text-xs font-sans font-normal text-zinc-400">artículos</span>
                    </p>
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Stock actual ≤ mínimo
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                </div>

                {/* 4. Alertas de Lotes por Vencer / Vencidos (FEFO) */}
                <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-5 flex items-center justify-between hover:border-rose-500/30 transition-colors duration-160 ease-out-expo">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-zinc-400 block">Caducidad de lotes</span>
                    <p className="text-2xl font-mono tabular-nums font-bold text-rose-400">
                      {filteredExpiringLots.filter(l => l.status === 'EXPIRED' || l.status === 'EXPIRING_SOON').length} <span className="text-xs font-sans font-normal text-zinc-400">lotes</span>
                    </p>
                    <p className="text-[11px] text-zinc-400 font-medium">
                      Vencidos o próximos a vencer
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Gráfico Dinámico de Ventas Reales */}
              <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-6 space-y-6 relative">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-zinc-800/80 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 12l3-3 3 3 4-4M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-zinc-100">
                          {salesTimeline.some((r) => String(r.periodKey || '').includes(':'))
                            ? 'Historial de ventas por hora'
                            : 'Historial de ventas diarias'}
                        </h3>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/25">
                          {activeDateLabel}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400">
                        {salesTimeline.some((r) => String(r.periodKey || '').includes(':'))
                          ? 'Ingresos reales registrados en caja por hora de operación'
                          : 'Ingresos reales registrados en caja por día de operación'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                      <span className="text-xs font-medium text-zinc-300">Ingresos (Bs.)</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportSalesReportPDF}
                      className="btn-press px-3 py-1.5 rounded-lg bg-[#0c0e12] hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/40 text-zinc-200 hover:text-amber-400 text-xs font-semibold flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                      title="Descargar informe de ventas del período seleccionado en PDF"
                    >
                      <svg className="w-3.5 h-3.5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Exportar PDF</span>
                    </button>
                  </div>
                </div>

                {/* Gráfico SVG Reactivo con datos reales */}
                <div className="relative" ref={chartContainerRef}>
                  {loadingSales ? (
                    <div className="h-64 flex items-center justify-center text-zinc-500 text-xs">
                      Cargando histórico de ventas...
                    </div>
                  ) : points.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-zinc-500 text-xs">
                      No hay ventas registradas aún.
                    </div>
                  ) : (
                    <>
                      <div className="w-full overflow-x-auto pb-2 custom-scrollbar">
                        <svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full min-w-[680px] sm:min-w-0 h-64 sm:h-80 overflow-visible select-none">
                        <defs>
                          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.26" />
                            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Líneas de cuadrícula horizontales */}
                        {[0, 0.25, 0.5, 0.75, 1].map((p, i) => {
                          const gridVal = p * maxRevenueVal;
                          const y = padTop + chartPlotH - p * chartPlotH;
                          return (
                            <g key={i}>
                              <line
                                x1={padLeft}
                                y1={y}
                                x2={chartWidth - padRight}
                                y2={y}
                                stroke="#27272a"
                                strokeDasharray="4 4"
                              />
                              <text
                                x={padLeft - 10}
                                y={y + 4}
                                fill="#a1a1aa"
                                fontSize="11"
                                fontWeight="600"
                                textAnchor="end"
                                className="font-mono tabular-nums"
                              >
                                {gridVal >= 1000 ? `${(gridVal / 1000).toFixed(1)}k` : Math.round(gridVal)}
                              </text>
                            </g>
                          );
                        })}

                        {/* Área bajo la curva */}
                        {areaPathD && <path d={areaPathD} fill="url(#chartGradient)" />}

                        {/* Línea de la Curva */}
                        {pathD && (
                          <path
                            d={pathD}
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="2.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}

                        {/* Puntos y áreas interactivas */}
                        {points.map((p, index) => (
                          <g key={index}>
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={hoveredIndex === index ? 5.5 : 3.5}
                              className={`${
                                hoveredIndex === index
                                  ? 'fill-amber-400 stroke-[#0c0e12] stroke-[2.5px]'
                                  : 'fill-amber-500'
                              } transition-[r,fill] duration-150 ease-out-expo cursor-pointer`}
                              onMouseEnter={(e) => handlePointHover(e, index)}
                              onMouseLeave={() => setHoveredIndex(null)}
                            />
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r="16"
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={(e) => handlePointHover(e, index)}
                              onMouseLeave={() => setHoveredIndex(null)}
                            />
                          </g>
                        ))}

                        {/* Etiquetas Eje X dentro del SVG */}
                        {points
                          .filter((_, i) => i % Math.ceil(points.length / 8) === 0 || i === points.length - 1)
                          .map((p, i) => (
                            <text
                              key={i}
                              x={p.x}
                              y={chartHeight - 10}
                              textAnchor="middle"
                              fontSize="11"
                              fill="#a1a1aa"
                              className="font-mono tabular-nums font-medium"
                            >
                              {p.date ? (String(p.date).includes(':') ? p.date : String(p.date).slice(5)) : ''}
                            </text>
                          ))}
                        </svg>
                      </div>

                      {/* Tooltip flotante interactivo */}
                      {hoveredIndex !== null && points[hoveredIndex] && (
                        <div
                          className="absolute bg-[#0c0e12] border border-zinc-700/90 rounded-xl p-3 shadow-2xl pointer-events-none z-30 flex flex-col gap-1 transition-[left,top] duration-100 ease-out"
                          style={{
                            left: `${Math.max(90, Math.min(tooltipPos.x, (chartContainerRef.current?.offsetWidth || 1000) - 90))}px`,
                            top: tooltipPos.y < 95 ? `${tooltipPos.y + 14}px` : `${tooltipPos.y - 12}px`,
                            transform: tooltipPos.y < 95 ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
                          }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            <span className="font-mono tabular-nums text-[10px] text-zinc-400 font-semibold">
                              {points[hoveredIndex].date}
                            </span>
                          </div>
                          <div className="font-mono tabular-nums font-bold text-sm text-zinc-100">
                            Bs. {points[hoveredIndex].val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          <span className="font-mono tabular-nums text-[10px] text-amber-400 font-medium bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 self-start">
                            {points[hoveredIndex].desc}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

          {/* ========================================================================= */}
          {/* TABLA: ALERTA DE STOCK DEL PRODUCTO                                       */}
          {/* ========================================================================= */}
          <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-4 sm:p-6 space-y-4">
            {/* Cabecera con Título e Icono de Información */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="font-bold text-zinc-100 text-base flex items-center gap-2">
                  Alerta de stock de productos
                  <span
                    className="w-4 h-4 rounded-full bg-zinc-800 text-zinc-300 font-mono text-[10px] font-bold inline-flex items-center justify-center cursor-help border border-zinc-700"
                    title="Listado de productos con existencias por debajo del umbral mínimo configurado"
                  >
                    i
                  </span>
                </h3>
              </div>

              {/* Botones de Exportación / Herramientas */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Selector de Filas por Página */}
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-zinc-400 font-medium">Mostrar:</span>
                  <select
                    value={stockItemsPerPage}
                    onChange={(e) => {
                      setStockItemsPerPage(Number(e.target.value));
                      setStockCurrentPage(1);
                    }}
                    className="bg-[#0c0e12] border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 font-semibold font-mono tabular-nums outline-none cursor-pointer focus:border-amber-500/70 transition-colors duration-160"
                  >
                    <option value={5}>5 filas</option>
                    <option value={10}>10 filas</option>
                    <option value={20}>20 filas</option>
                    <option value={50}>50 filas</option>
                    <option value={999999}>Ver todas</option>
                  </select>
                </div>

                {/* Buscador de productos en alerta */}
                <div className="relative w-full sm:w-auto sm:min-w-[200px]">
                  <input
                    type="text"
                    placeholder="Buscar producto o código..."
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500/70 transition-colors duration-160"
                  />
                  <svg className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                <button
                  onClick={() => handleExport('excel')}
                  className="px-3 py-1.5 bg-[#0c0e12] hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800 rounded-lg text-xs font-medium transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Exportar Excel
                </button>
                <button
                  onClick={() => handleExport('impresion')}
                  className="px-3 py-1.5 bg-[#0c0e12] hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800 rounded-lg text-xs font-medium transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  Impresión
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  className="px-3 py-1.5 bg-[#0c0e12] hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800 rounded-lg text-xs font-medium transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-rose-400" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Exportar PDF
                </button>
              </div>
            </div>

            {/* Tabla con Filas Cebra */}
            <div className="border border-zinc-800/90 rounded-xl overflow-x-auto bg-[#0c0e12]">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800 text-[11px] font-semibold">
                    <th className="py-3 px-4">Producto</th>
                    <th className="py-3 px-4">Ubicación</th>
                    <th className="py-3 px-4">Stock actual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingAlerts ? (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-zinc-500">
                        <div className="inline-flex items-center gap-2 text-xs">
                          <div className="w-4 h-4 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin"></div>
                          <span>Consultando existencias de la base de datos...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-zinc-400 text-xs">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto mb-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        {tableSearch ? 'No se encontraron productos coincidentes con la búsqueda.' : 'No se registran productos con stock bajo o agotado actualmente.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedStockProducts.map((item, index) => {
                      const stockVal = item.Stock ?? item.currentStock ?? 0;
                      const isOutOfStock = stockVal === 0;
                      return (
                        <tr
                          key={item.ProductoID || index}
                          className={`group hover:bg-zinc-800/40 transition-colors duration-160 ease-out-expo ${
                            index % 2 === 0 ? 'bg-zinc-900/20' : 'bg-transparent'
                          }`}
                        >
                          {/* 1. Columna: Producto */}
                          <td className="py-3 px-4 text-zinc-300">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                  isOutOfStock ? 'bg-rose-500' : 'bg-amber-400'
                                }`}
                                title={isOutOfStock ? 'Producto Agotado' : 'Stock Bajo'}
                              ></span>
                              <div>
                                <span className="font-semibold text-zinc-100">
                                  {item.Nombre}
                                </span>
                                <span className="text-zinc-500 text-xs ml-2 font-mono tabular-nums">
                                  ({item.Codigo || item.CodigoBarras || `PRD-${item.ProductoID}`})
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* 2. Columna: Ubicación */}
                          <td className="py-3 px-4 text-zinc-300 whitespace-nowrap">
                            {item.Ubicacion ? (
                              <span className="text-zinc-200 font-medium">
                                {item.Ubicacion.Almacen ? <span className="font-mono text-amber-400 mr-1">[{item.Ubicacion.Almacen.Nombre}]</span> : ''}
                                {item.Ubicacion.Descripcion || item.Ubicacion.Nombre}
                              </span>
                            ) : (
                              <span className="text-zinc-600 italic">Sin asignar</span>
                            )}
                          </td>

                          {/* 3. Columna: Stock Actual */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center justify-between sm:justify-start gap-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-md font-mono tabular-nums text-[10px] font-bold border ${
                                  isOutOfStock
                                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                }`}
                              >
                                {isOutOfStock
                                  ? `AGOTADO (0 ${item.Unidad?.Abreviacion || item.Unidad?.Nombre || 'UNID'})`
                                  : `${stockVal} ${item.Unidad?.Abreviacion || item.Unidad?.Nombre || 'UNID'} (BAJO)`}
                              </span>
                              <Link
                                to={`/productsView?openHistory=${item.ProductoID}`}
                                state={{ openHistoryFor: item.ProductoID }}
                                title="Ver producto y abrir historial de existencias"
                                className="text-[11px] text-amber-400 hover:text-amber-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-160 ease-out-expo font-semibold"
                              >
                                Ver en productos →
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pie de Tabla con Contador y Paginación Dinámica */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-zinc-400 font-medium">
              <div className="font-mono tabular-nums text-[11px]">
                Mostrando {stockTotalItems === 0 ? 0 : stockStartIndex + 1} a {stockEndIndex} de {stockTotalItems} producto{stockTotalItems === 1 ? '' : 's'} en alerta
                {criticalProducts.length !== stockTotalItems && (
                  <span className="text-zinc-500 ml-1">({criticalProducts.length} total)</span>
                )}
              </div>
              {stockTotalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-1 max-w-full">
                  <button
                    onClick={() => setStockCurrentPage(1)}
                    disabled={stockValidPage === 1}
                    title="Primera página"
                    className="hidden sm:inline-flex px-2 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press font-mono text-xs"
                  >
                    «
                  </button>
                  <button
                    onClick={() => setStockCurrentPage(p => Math.max(1, p - 1))}
                    disabled={stockValidPage === 1}
                    className="px-2 sm:px-2.5 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press text-xs font-medium"
                  >
                    <span className="hidden sm:inline">Anterior</span>
                    <span className="sm:hidden">‹</span>
                  </button>
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {getPaginationNumbers(stockValidPage, stockTotalPages).map((pageNum, idx) => {
                      if (pageNum === '...') {
                        return <span key={`stock-ellipsis-${idx}`} className="px-1 text-zinc-600 font-mono">…</span>;
                      }
                      const isActive = pageNum === stockValidPage;
                      return (
                        <button
                          key={`stock-page-${pageNum}`}
                          onClick={() => setStockCurrentPage(pageNum)}
                          className={`min-w-[28px] h-7 px-1.5 flex items-center justify-center font-mono tabular-nums text-xs rounded-lg transition-colors duration-160 ease-out-expo btn-press font-bold ${
                            isActive
                              ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                              : 'bg-[#0c0e12] border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => setStockCurrentPage(p => Math.min(stockTotalPages, p + 1))}
                    disabled={stockValidPage === stockTotalPages}
                    className="px-2 sm:px-2.5 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press text-xs font-medium"
                  >
                    <span className="hidden sm:inline">Siguiente</span>
                    <span className="sm:hidden">›</span>
                  </button>
                  <button
                    onClick={() => setStockCurrentPage(stockTotalPages)}
                    disabled={stockValidPage === stockTotalPages}
                    title="Última página"
                    className="hidden sm:inline-flex px-2 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press font-mono text-xs"
                  >
                    »
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* TABLA 2: ALERTAS DE CADUCIDAD Y VENCIMIENTO DE LOTES (MOTOR FEFO)         */}
          {/* ========================================================================= */}
          <div className="bg-[#12151c] border border-zinc-800/90 rounded-2xl p-4 sm:p-6 space-y-5">
            {/* Cabecera de la Sección */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                    <span>Control de Caducidad y Vencimiento de Lotes</span>
                    <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/25 rounded-md text-[10px] font-mono tabular-nums font-semibold">
                      {filteredExpiringLots.length} lotes
                    </span>
                  </h3>
                  <p className="text-zinc-400 text-xs mt-0.5">
                    Monitoreo de insumos perecederos (pinturas, químicos, selladores y adhesivos) para priorizar su salida en mostrador.
                  </p>
                </div>
              </div>

              <Link
                to="/productsView"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0c0e12] hover:bg-zinc-800 text-amber-400 border border-zinc-800 rounded-xl text-xs font-semibold transition-colors duration-160 ease-out-expo btn-press self-start md:self-auto"
              >
                <span>Ver inventario y lotes →</span>
              </Link>
            </div>

            {/* Controles de Búsqueda, Filtro, Filas por página y Exportación */}
            <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
              {/* Filtro por Estado de Vencimiento y Selector de Filas */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-zinc-400">Filtrar:</span>
                  <select
                    value={expiringFilter}
                    onChange={(e) => setExpiringFilter(e.target.value)}
                    className="bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-1.5 text-zinc-200 text-xs font-semibold outline-none focus:border-amber-500/70 transition-colors duration-160 ease-out-expo cursor-pointer"
                  >
                    <option value="ALL">Todos los lotes con caducidad</option>
                    <option value="EXPIRED">Lotes vencidos</option>
                    <option value="EXPIRING_SOON">Críticos (menos de 30 días)</option>
                    <option value="WARNING">Alerta preventiva (menos de 60 días)</option>
                    <option value="OPTIMAL">Vigentes (más de 60 días)</option>
                    <option value="CRITICAL_ALL">Vencidos + Críticos</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-semibold text-zinc-400">Mostrar:</span>
                  <select
                    value={expiringItemsPerPage}
                    onChange={(e) => setExpiringItemsPerPage(Number(e.target.value))}
                    className="bg-[#0c0e12] border border-zinc-800 rounded-xl px-2.5 py-1.5 text-zinc-200 text-xs font-mono tabular-nums font-semibold outline-none focus:border-amber-500/70 transition-colors duration-160 ease-out-expo cursor-pointer"
                  >
                    <option value={5}>5 lotes</option>
                    <option value={10}>10 lotes</option>
                    <option value={20}>20 lotes</option>
                    <option value={50}>50 lotes</option>
                    <option value={100}>100 lotes</option>
                    <option value={9999}>Ver todos</option>
                  </select>
                </div>
              </div>

              {/* Botones de Exportación */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => handleExportExpiring('excel')}
                  className="px-3 py-1.5 bg-[#0c0e12] hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800 rounded-lg text-xs font-medium transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Exportar Excel
                </button>
                <button
                  onClick={() => handleExportExpiring('impresion')}
                  className="px-3 py-1.5 bg-[#0c0e12] hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800 rounded-lg text-xs font-medium transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  Impresión
                </button>
                <button
                  onClick={() => handleExportExpiring('pdf')}
                  className="px-3 py-1.5 bg-[#0c0e12] hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800 rounded-lg text-xs font-medium transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-rose-400" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Exportar PDF
                </button>
              </div>

              {/* Buscador de Lotes */}
              <div className="relative w-full sm:w-64">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="Buscar lote, producto..."
                  value={expiringSearch}
                  onChange={(e) => setExpiringSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-xl focus:border-amber-500/70 transition-colors duration-160 ease-out-expo text-xs text-zinc-100 placeholder-zinc-500 outline-none"
                />
              </div>
            </div>

            {/* Tabla de Lotes FEFO */}
            <div className="border border-zinc-800/90 rounded-xl overflow-x-auto bg-[#0c0e12]">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800 text-[11px] font-semibold whitespace-nowrap">
                    <th className="py-3 px-4">Producto</th>
                    <th className="py-3 px-4">Lote #</th>
                    <th className="py-3 px-4">Fecha caducidad</th>
                    <th className="py-3 px-4">Estado de Vencimiento</th>
                    <th className="py-3 px-4">Stock lote</th>
                    <th className="py-3 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingExpiring ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-zinc-500">
                        <div className="inline-flex items-center gap-2 text-xs">
                          <div className="w-4 h-4 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin"></div>
                          <span>Consultando caducidad de lotes...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredExpiringLots.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-zinc-400 text-xs">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto mb-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        {expiringSearch ? 'No se encontraron lotes coincidentes con la búsqueda.' : 'No se registran productos vencidos ni en riesgo crítico de caducidad.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedExpiringLots.map((lot, index) => {
                      const isExpired = lot.status === 'EXPIRED';
                      const isSoon = lot.status === 'EXPIRING_SOON';
                      const isWarning = lot.status === 'WARNING';
                      return (
                        <tr
                          key={lot.LoteID || index}
                          className={`group hover:bg-zinc-800/40 transition-colors duration-160 ease-out-expo ${
                            index % 2 === 0 ? 'bg-zinc-900/20' : 'bg-transparent'
                          }`}
                        >
                          {/* 1. Producto */}
                          <td className="py-3 px-4 text-zinc-300">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                  isExpired
                                    ? 'bg-rose-500'
                                    : isSoon
                                    ? 'bg-amber-500'
                                    : isWarning
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-400'
                                }`}
                              ></span>
                              <div>
                                <span className="font-semibold text-zinc-100 block">
                                  {lot.ProductoNombre}
                                </span>
                                <span className="text-zinc-500 text-[11px] font-mono tabular-nums">
                                  {lot.CodigoBarras || `PRD-${lot.ProductoID}`} • {lot.Marca || 'General'}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* 2. Lote # */}
                          <td className="py-3 px-4 text-zinc-300 font-mono tabular-nums font-medium whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px]">
                              {lot.NotaLote || `LOTE-${lot.LoteID}`}
                            </span>
                          </td>

                          {/* 3. Fecha Caducidad */}
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-zinc-100 whitespace-nowrap">
                            {lot.FechaVencimiento || '—'}
                          </td>

                          {/* 4. Estado / Semáforo */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono tabular-nums text-[10px] font-bold uppercase border ${
                                isExpired
                                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                  : isSoon
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : isWarning
                                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/25'
                                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isExpired
                                    ? 'bg-rose-400'
                                    : isSoon || isWarning
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-400'
                                }`}
                              ></span>
                              <span>
                                {isExpired
                                  ? `Vencido (${Math.abs(lot.daysRemaining)}d)`
                                  : isSoon
                                  ? `Crítico (${lot.daysRemaining}d)`
                                  : isWarning
                                  ? `Preventivo (${lot.daysRemaining}d)`
                                  : `Vigente (${lot.daysRemaining}d)`}
                              </span>
                            </span>
                          </td>

                          {/* 5. Stock Lote */}
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-zinc-200 whitespace-nowrap">
                            {lot.Stock} <span className="text-zinc-500 font-sans text-[11px] font-normal">{lot.Unidad || 'UNID'}</span>
                          </td>

                          {/* 6. Acción */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {isAdmin && isExpired && (
                                <button
                                  type="button"
                                  onClick={(e) => handleDismissExpiredLot(e, lot)}
                                  title="Dar de baja este lote vencido y registrar merma en Kardex"
                                  className="text-[11px] px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 font-semibold transition-colors duration-160 ease-out-expo btn-press flex items-center gap-1 cursor-pointer"
                                >
                                  <span>✕ Descartar</span>
                                </button>
                              )}
                              <Link
                                to={`/productsView?openHistory=${lot.ProductoID}`}
                                state={{ openHistoryFor: lot.ProductoID }}
                                title="Ver producto y abrir su historial de existencias de productos"
                                className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold transition-colors duration-160 ease-out-expo flex items-center gap-1"
                              >
                                <span>Ver producto e historial →</span>
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pie de Tabla con Contador y Paginación Dinámica */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-zinc-400 font-medium">
              <div className="font-mono tabular-nums text-[11px]">
                Mostrando {expiringTotalItems === 0 ? 0 : expiringStartIndex + 1} a {expiringEndIndex} de {expiringTotalItems} lote{expiringTotalItems === 1 ? '' : 's'} monitoreado{expiringTotalItems === 1 ? '' : 's'}
                {expiringLots.length !== expiringTotalItems && (
                  <span className="text-zinc-500 ml-1">({expiringLots.length} total)</span>
                )}
              </div>
              {expiringTotalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-1 max-w-full">
                  <button
                    onClick={() => setExpiringCurrentPage(1)}
                    disabled={expiringValidPage === 1}
                    title="Primera página"
                    className="hidden sm:inline-flex px-2 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press font-mono text-xs"
                  >
                    «
                  </button>
                  <button
                    onClick={() => setExpiringCurrentPage(p => Math.max(1, p - 1))}
                    disabled={expiringValidPage === 1}
                    className="px-2 sm:px-2.5 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press text-xs font-medium"
                  >
                    <span className="hidden sm:inline">Anterior</span>
                    <span className="sm:hidden">‹</span>
                  </button>
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {getPaginationNumbers(expiringValidPage, expiringTotalPages).map((pageNum, idx) => {
                      if (pageNum === '...') {
                        return <span key={`exp-ellipsis-${idx}`} className="px-1 text-zinc-600 font-mono">…</span>;
                      }
                      const isActive = pageNum === expiringValidPage;
                      return (
                        <button
                          key={`exp-page-${pageNum}`}
                          onClick={() => setExpiringCurrentPage(pageNum)}
                          className={`min-w-[28px] h-7 px-1.5 flex items-center justify-center font-mono tabular-nums text-xs rounded-lg transition-colors duration-160 ease-out-expo btn-press font-bold ${
                            isActive
                              ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                              : 'bg-[#0c0e12] border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => setExpiringCurrentPage(p => Math.min(expiringTotalPages, p + 1))}
                    disabled={expiringValidPage === expiringTotalPages}
                    className="px-2 sm:px-2.5 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press text-xs font-medium"
                  >
                    <span className="hidden sm:inline">Siguiente</span>
                    <span className="sm:hidden">›</span>
                  </button>
                  <button
                    onClick={() => setExpiringCurrentPage(expiringTotalPages)}
                    disabled={expiringValidPage === expiringTotalPages}
                    title="Última página"
                    className="hidden sm:inline-flex px-2 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-160 ease-out-expo btn-press font-mono text-xs"
                  >
                    »
                  </button>
                </div>
              )}
            </div>
          </div>
            </>
          )}
        </div>
      </main>

      {homeToast && (
        <div
          className={`fixed bottom-6 right-6 z-50 max-w-md px-4 py-3 rounded-xl border shadow-2xl text-xs font-bold flex items-center gap-2.5 animate-toast-in ${
            homeToast.type === 'error'
              ? 'bg-[#181214] border-rose-500/40 text-rose-300'
              : 'bg-[#121815] border-emerald-500/40 text-emerald-300'
          }`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${homeToast.type === 'error' ? 'bg-rose-400' : 'bg-emerald-400'}`} />
          <span>{homeToast.text}</span>
        </div>
      )}
    </div>
  );
}

export default Home;
