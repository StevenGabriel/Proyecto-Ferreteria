import React, { useState, useEffect, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import Sidebar from '../../components/sidebar/sidebar';
import Topbar from '../../components/topbar/topbar';
import { useSidebar } from '../../context/SidebarContext';
import { getClients, createClient, updateClient, deleteClient, getEmployees } from '../../services/api';
import { LOYALTY_TIERS } from '../../constants/loyalty';
export { LOYALTY_TIERS };

const WALKIN_DEFAULT_CLIENT = {
  ClienteID: 1,
  TipoContacto: 'Individual',
  CodigoContacto: 'CO0461',
  NombreEmpresa: '',
  Prefijo: '',
  Nombres: 'CLIENTE GENERAL',
  SegundoNombre: '',
  Apellidos: '(VENTA DIRECTA)',
  Nombre: 'CLIENTE GENERAL (VENTA DIRECTA)',
  RazonSocial: 'CLIENTE GENERAL (VENTA DIRECTA)',
  TipoDocumentoSIAT: 'NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA',
  NIT: '0',
  Movil: '0',
  TelefonoAlternativo: '',
  LineaFija: '',
  Email: '',
  FechaNacimiento: '',
  AsignadoA: '',
  Direccion: 'Ventas en Mostrador',
  Ciudad: 'Cochabamba',
  NivelLealtad: 'Estandar',
  DescuentoPorcentaje: 0,
  TotalComprasAcumulado: 0,
  createdAt: '2026-09-01T08:00:00.000Z'
};

const DEFAULT_CLIENTS = [WALKIN_DEFAULT_CLIENT];

const SIAT_DOC_TYPES = [
  'NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA',
  'CI - CÉDULA DE IDENTIDAD'
];

const sanitizeLettersOnly = (val) =>
  String(val || '').replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, '').replace(/\s{2,}/g, ' ');

const sanitizePrefijo = (val) =>
  String(val || '').replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ.\s]/g, '').replace(/\s{2,}/g, ' ');

const sanitizeDigitsOnly = (val) => String(val || '').replace(/\D/g, '');

const sanitizeComplemento = (val) =>
  String(val || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 2);

const sanitizeNitFactura = (val) => sanitizeDigitsOnly(val).slice(0, 12);

const isCiDocumentType = (tipoDoc) => String(tipoDoc || '').startsWith('CI');
const isNitDocumentType = (tipoDoc) => String(tipoDoc || '').startsWith('NIT');

const getDocumentFieldLabel = (tipoDoc) => {
  if (isCiDocumentType(tipoDoc)) return 'Número de CI:';
  return 'NIT / CI para Comprobante:';
};

const getDocumentPlaceholder = (tipoDoc) => {
  if (isCiDocumentType(tipoDoc)) return 'Ej. 7894561 o 0 si no tiene';
  return 'Ej. 280376027 o 0 si no tiene';
};

const buildClientCi = (numero, tieneComplemento, complemento) => {
  const base = String(numero || '').trim();
  if (!base || base === '0') return '0';
  const comp = tieneComplemento && complemento.trim() ? `-${complemento.trim().toUpperCase()}` : '';
  return `${base}${comp}`.trim();
};

const parseClientCi = (rawValue) => {
  const value = String(rawValue || '').trim();
  if (!value || value === '0') {
    return { numero: value, tieneComplemento: false, complemento: '' };
  }
  const docPart = value.split(/\s+/)[0] || '';
  const [rawNum, rawComp] = docPart.split('-');
  const numero = sanitizeDigitsOnly(rawNum || '');
  const complemento = rawComp ? sanitizeComplemento(rawComp) : '';
  return {
    numero,
    tieneComplemento: complemento.length > 0,
    complemento
  };
};

const isWalkInGeneralClient = (c) => {
  const nit = String(c?.NIT ?? c?.nit ?? '0').trim();
  const nombre = String(c?.Nombre ?? c?.name ?? c?.RazonSocial ?? '').toLowerCase();
  return (nit === '' || nit === '0') && nombre.includes('cliente general');
};

const getClientMergeKey = (c) => {
  if (isWalkInGeneralClient(c)) return 'WALKIN_CLIENTE_GENERAL';
  const nitStr = String(c?.NIT ?? c?.nit ?? '0').trim();
  if (nitStr && nitStr !== '0') return `NIT_${nitStr}`;
  return `NAME_${String(c?.Nombre ?? c?.name ?? c?.RazonSocial ?? '').trim().toUpperCase()}`;
};

const sortClientsConsistently = (list) =>
  [...list].sort((a, b) => {
    const aWalkIn = isWalkInGeneralClient(a);
    const bWalkIn = isWalkInGeneralClient(b);
    if (aWalkIn !== bWalkIn) return aWalkIn ? 1 : -1;

    const aLocalNew = (a.ClienteID || 0) > 1000000000000;
    const bLocalNew = (b.ClienteID || 0) > 1000000000000;
    if (aLocalNew !== bLocalNew) return aLocalNew ? -1 : 1;

    const spendDiff = (parseFloat(b.TotalComprasAcumulado) || 0) - (parseFloat(a.TotalComprasAcumulado) || 0);
    if (spendDiff !== 0) return spendDiff;
    return (b.ClienteID || 0) - (a.ClienteID || 0);
  });

function ClientView() {
  const { isCollapsed } = useSidebar();

  // Clientes sincronizados con POS
  const [clients, setClients] = useState(() => {
    try {
      const saved = localStorage.getItem('cyc_pos_clients');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map((c, i) => {
            const nivel = c.NivelLealtad || c.loyaltyTier || (c.DescuentoPorcentaje >= 15 ? 'Mayorista' : c.DescuentoPorcentaje >= 10 ? 'Constructor' : c.DescuentoPorcentaje >= 5 ? 'Frecuente' : 'Estandar');
            const tierObj = LOYALTY_TIERS[nivel] || LOYALTY_TIERS.Estandar;
            const descPct = c.DescuentoPorcentaje !== undefined ? parseFloat(c.DescuentoPorcentaje) : tierObj.discount;

            return {
              ClienteID: c.ClienteID || c.id || i + 1,
              TipoContacto: c.TipoContacto || (c.NombreEmpresa ? 'Empresa' : 'Individual'),
              CodigoContacto: c.CodigoContacto || `CO${String(460 + i + 1).padStart(4, '0')}`,
              NombreEmpresa: c.NombreEmpresa || '',
              Prefijo: c.Prefijo || '',
              Nombres: c.Nombres || c.name || c.Nombre || '',
              SegundoNombre: c.SegundoNombre || '',
              Apellidos: c.Apellidos || '',
              Nombre: c.Nombre || c.name || c.NombreEmpresa || 'Cliente',
              RazonSocial: (c.RazonSocial || c.Nombre || c.name || 'SIN NOMBRE').toUpperCase(),
              TipoDocumentoSIAT: c.TipoDocumentoSIAT || 'NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA',
              NIT: c.NIT || c.nit || '0',
              Movil: c.Movil || c.Telefono || c.phone || '0',
              TelefonoAlternativo: c.TelefonoAlternativo || '',
              LineaFija: c.LineaFija || '',
              Email: c.Email || c.email || '',
              FechaNacimiento: c.FechaNacimiento || '',
              AsignadoA: c.AsignadoA || '',
              Direccion: c.Direccion || c.address || '',
              Ciudad: c.Ciudad || 'Cochabamba',
              NivelLealtad: nivel,
              DescuentoPorcentaje: descPct,
              TotalComprasAcumulado: parseFloat(c.TotalComprasAcumulado || c.totalCompras || 0),
              createdAt: c.createdAt || new Date().toISOString()
            };
          });
          return sortClientsConsistently(normalized);
        }
      }
    } catch (e) {
      console.warn('Error leyendo clientes de localStorage:', e);
    }
    return sortClientsConsistently(DEFAULT_CLIENTS);
  });

  // Sincronizar clientes reales desde SQL Server al abrir la vista (excluyendo empleados/staff)
  useEffect(() => {
    let cancelled = false;

    const syncClientsWithDatabase = async () => {
      try {
        const [initialDbClients, staffList] = await Promise.all([
          getClients(),
          getEmployees().catch(() => [])
        ]);

        if (cancelled || !Array.isArray(initialDbClients)) return;

        const staffIdSet = new Set();
        const staffEmailSet = new Set();
        const staffNitSet = new Set();
        if (Array.isArray(staffList)) {
          staffList.forEach((emp) => {
            const empId = emp.EmpleadoID || emp.PersonaID || emp.id;
            if (empId) staffIdSet.add(Number(empId));
            const empEmail = String(emp.Correo || emp.correo || emp.Email || emp.email || emp.CuentaUsuario?.Correo || '').trim().toLowerCase();
            if (empEmail) staffEmailSet.add(empEmail);
            const empNit = String(emp.CI_NIT || emp.ciNit || emp.NIT || emp.Persona?.CI_NIT || '').trim();
            if (empNit && empNit !== '0') staffNitSet.add(empNit);
          });
        }

        const isStaffRecord = (rec) => {
          const recId = Number(rec.ClienteID || rec.id || 0);
          const recEmail = String(rec.Email || rec.email || '').trim().toLowerCase();
          const recNit = String(rec.NIT || rec.nit || '').trim();
          if (recId && staffIdSet.has(recId)) return true;
          if (recEmail && staffEmailSet.has(recEmail)) return true;
          if (recNit && recNit !== '0' && staffNitSet.has(recNit)) return true;
          return false;
        };

        // Migrar a SQL Server cualquier cliente creado localmente en localStorage (IDs tipo Date.now() >= 1000000000000)
        let dbClients = [...initialDbClients];
        let localParsed = [];
        try {
          const rawSaved = localStorage.getItem('cyc_pos_clients');
          if (rawSaved) {
            const parsed = JSON.parse(rawSaved);
            if (Array.isArray(parsed)) localParsed = parsed;
          }
        } catch {}

        const pendingLocalClients = localParsed.filter((loc) => {
          const idNum = Number(loc.ClienteID || loc.id || 0);
          if (idNum < 1000000000000) return false;
          if (isWalkInGeneralClient(loc) || isStaffRecord(loc)) return false;
          const locNit = String(loc.NIT || loc.nit || '0').trim().toUpperCase();
          const locName = String(loc.Nombre || loc.name || loc.NombreEmpresa || '').trim().toUpperCase();
          const existsInDb = dbClients.some((dbc) => {
            const dbNit = String(dbc.NIT || dbc.nit || '0').trim().toUpperCase();
            const dbName = String(dbc.Nombre || dbc.name || dbc.NombreEmpresa || '').trim().toUpperCase();
            if (locNit && locNit !== '0' && dbNit === locNit) return true;
            if (locName && dbName === locName) return true;
            return false;
          });
          return !existsInDb;
        });

        const migratedMetaById = new Map();
        for (const pending of pendingLocalClients) {
          try {
            const createdRes = await createClient(pending);
            if (createdRes?.client) {
              dbClients.unshift(createdRes.client);
              migratedMetaById.set(Number(createdRes.client.ClienteID), pending);
            }
          } catch (migErr) {
            console.warn('Aviso migrando cliente local a SQL Server:', migErr?.response?.data?.message || migErr.message);
          }
        }

        if (cancelled) return;

        setClients((prev) => {
          const prevById = new Map();
          prev.forEach((loc) => {
            const idNum = Number(loc.ClienteID || loc.id || 0);
            if (idNum > 0 && !isStaffRecord(loc)) {
              prevById.set(idNum, loc);
            }
          });
          migratedMetaById.forEach((meta, newId) => {
            prevById.set(newId, meta);
          });

          const normalizedDbList = [];
          dbClients.forEach((dbc, idx) => {
            if (isStaffRecord(dbc) || isWalkInGeneralClient(dbc)) return;
            const idNum = Number(dbc.ClienteID || dbc.id || idx + 2);
            const localSaved = prevById.get(idNum);

            const resolvedTipo = dbc.TipoContacto || (dbc.NombreEmpresa ? 'Empresa' : 'Individual');
            const rawName = String(dbc.Nombre || dbc.name || 'Cliente').trim();
            const rawRazon = String(dbc.RazonSocial || rawName || 'SIN NOMBRE').trim().toUpperCase();
            const nitStr = String(dbc.NIT ?? dbc.nit ?? '0').trim() || '0';
            const phoneStr = String(dbc.Movil ?? dbc.Telefono ?? dbc.phone ?? '0').trim() || '0';
            const emailStr = String(dbc.Email ?? dbc.email ?? '').trim();

            const dbFirstNames = resolvedTipo === 'Empresa' ? '' : String(dbc.Nombres || '').trim();
            const dbLastNames = resolvedTipo === 'Empresa' ? '' : String(dbc.Apellidos || '').trim();
            const joinedLocalFirst = [localSaved?.Nombres, localSaved?.SegundoNombre].filter(Boolean).join(' ').trim();
            const preserveSplitMiddle =
              resolvedTipo !== 'Empresa' &&
              Boolean(localSaved?.SegundoNombre) &&
              joinedLocalFirst.toUpperCase() === dbFirstNames.toUpperCase();

            const defaultDocType = nitStr.includes('-')
              ? 'CI - CÉDULA DE IDENTIDAD'
              : 'NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA';

            normalizedDbList.push({
              ClienteID: idNum,
              TipoContacto: resolvedTipo,
              CodigoContacto: localSaved?.CodigoContacto || dbc.CodigoContacto || `CO${String(460 + idNum).padStart(4, '0')}`,
              NombreEmpresa: resolvedTipo === 'Empresa' ? (dbc.NombreEmpresa || rawName) : '',
              Prefijo: resolvedTipo === 'Empresa' ? '' : (localSaved?.Prefijo || ''),
              Nombres: resolvedTipo === 'Empresa' ? '' : (preserveSplitMiddle ? localSaved.Nombres : (dbFirstNames || rawName)),
              SegundoNombre: preserveSplitMiddle ? localSaved.SegundoNombre : '',
              Apellidos: resolvedTipo === 'Empresa' ? '' : dbLastNames,
              Nombre: resolvedTipo === 'Empresa'
                ? (dbc.NombreEmpresa || rawName)
                : [localSaved?.Prefijo, rawName].filter(Boolean).join(' ').trim(),
              RazonSocial: rawRazon,
              TipoDocumentoSIAT: localSaved?.TipoDocumentoSIAT || defaultDocType,
              NIT: nitStr,
              Movil: phoneStr,
              TelefonoAlternativo: localSaved?.TelefonoAlternativo || '',
              LineaFija: localSaved?.LineaFija || '',
              Email: emailStr,
              FechaNacimiento: localSaved?.FechaNacimiento || '',
              AsignadoA: localSaved?.AsignadoA || '',
              Direccion: localSaved?.Direccion || 'Cochabamba',
              Ciudad: localSaved?.Ciudad || 'Cochabamba',
              NivelLealtad: dbc.NivelLealtad || 'Estandar',
              DescuentoPorcentaje: dbc.DescuentoPorcentaje !== undefined ? parseFloat(dbc.DescuentoPorcentaje) : 0,
              TotalComprasAcumulado: parseFloat(dbc.TotalComprasAcumulado || 0),
              createdAt: localSaved?.createdAt || new Date().toISOString()
            });
          });

          const walkInSaved = prev.find(isWalkInGeneralClient) || WALKIN_DEFAULT_CLIENT;
          const finalWithWalkIn = [...normalizedDbList, walkInSaved];
          const sorted = sortClientsConsistently(finalWithWalkIn);

          try {
            const posFormat = sorted.map((c) => ({
              id: c.ClienteID,
              ClienteID: c.ClienteID,
              TipoContacto: c.TipoContacto,
              CodigoContacto: c.CodigoContacto,
              NombreEmpresa: c.NombreEmpresa,
              Prefijo: c.Prefijo,
              Nombres: c.Nombres,
              SegundoNombre: c.SegundoNombre,
              Apellidos: c.Apellidos,
              name: c.Nombre,
              Nombre: c.Nombre,
              RazonSocial: c.RazonSocial,
              TipoDocumentoSIAT: c.TipoDocumentoSIAT,
              nit: c.NIT,
              NIT: c.NIT,
              phone: c.Movil,
              Movil: c.Movil,
              Telefono: c.Movil,
              TelefonoAlternativo: c.TelefonoAlternativo,
              LineaFija: c.LineaFija,
              email: c.Email,
              Email: c.Email,
              FechaNacimiento: c.FechaNacimiento,
              AsignadoA: c.AsignadoA,
              address: c.Direccion,
              Direccion: c.Direccion,
              Ciudad: c.Ciudad,
              NivelLealtad: c.NivelLealtad || 'Estandar',
              DescuentoPorcentaje: c.DescuentoPorcentaje !== undefined ? c.DescuentoPorcentaje : 0,
              TotalComprasAcumulado: c.TotalComprasAcumulado || 0,
              createdAt: c.createdAt
            }));
            localStorage.setItem('cyc_pos_clients', JSON.stringify(posFormat));
          } catch {}

          return sorted;
        });
      } catch (err) {
        console.warn('Error sincronizando clientes desde SQL Server:', err);
      }
    };

    syncClientsWithDatabase();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistClients = (newClients) => {
    setClients(newClients);
    try {
      const posFormat = newClients.map(c => ({
        id: c.ClienteID,
        ClienteID: c.ClienteID,
        TipoContacto: c.TipoContacto,
        CodigoContacto: c.CodigoContacto,
        NombreEmpresa: c.NombreEmpresa,
        Prefijo: c.Prefijo,
        Nombres: c.Nombres,
        SegundoNombre: c.SegundoNombre,
        Apellidos: c.Apellidos,
        name: c.Nombre,
        Nombre: c.Nombre,
        RazonSocial: c.RazonSocial,
        TipoDocumentoSIAT: c.TipoDocumentoSIAT,
        nit: c.NIT,
        NIT: c.NIT,
        phone: c.Movil,
        Movil: c.Movil,
        Telefono: c.Movil,
        TelefonoAlternativo: c.TelefonoAlternativo,
        LineaFija: c.LineaFija,
        email: c.Email,
        Email: c.Email,
        FechaNacimiento: c.FechaNacimiento,
        AsignadoA: c.AsignadoA,
        address: c.Direccion,
        Direccion: c.Direccion,
        Ciudad: c.Ciudad,
        NivelLealtad: c.NivelLealtad || 'Estandar',
        DescuentoPorcentaje: c.DescuentoPorcentaje !== undefined ? c.DescuentoPorcentaje : 0,
        TotalComprasAcumulado: c.TotalComprasAcumulado || 0,
        createdAt: c.createdAt
      }));
      localStorage.setItem('cyc_pos_clients', JSON.stringify(posFormat));
    } catch (e) {
      console.warn('Error guardando clientes:', e);
    }
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [openActionMenuId, setOpenActionMenuId] = useState(null);

  // Filtros
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [filterDocType, setFilterDocType] = useState('ALL');
  const [filterTipoContacto, setFilterTipoContacto] = useState('ALL');
  const [filterLoyaltyTier, setFilterLoyaltyTier] = useState('ALL');

  // Visibilidad de columnas
  const [isColumnVisibilityOpen, setIsColumnVisibilityOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    accion: true,
    codigoContacto: true,
    tipo: true,
    programaLealtad: true,
    nombre: true,
    razonSocial: true,
    nit: true,
    email: true,
    telefono: true,
    añadido: true
  });

  // Modales
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);

  const initialFormState = {
    TipoContacto: 'Individual', // 'Individual' | 'Empresa'
    CodigoContacto: '',
    NombreEmpresa: '',
    Prefijo: '',
    Nombres: '',
    SegundoNombre: '',
    Apellidos: '',
    Movil: '0',
    TelefonoAlternativo: '',
    LineaFija: '',
    Email: '',
    FechaNacimiento: '',
    AsignadoA: '',
    RazonSocial: '',
    TipoDocumentoSIAT: 'NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA',
    NIT: '',
    TieneComplemento: false,
    CIComplemento: '',
    Direccion: '',
    Ciudad: 'Cochabamba',
    NivelLealtad: 'Estandar',
    DescuentoPorcentaje: 0,
    TotalComprasAcumulado: 0
  };

  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState('');

  // Toast
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);

  const playSuccessSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 659.25;
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch (e) { }
  };

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setShowToast(true);
    playSuccessSound();
    setTimeout(() => setShowToast(false), 4000);
  };

  useEffect(() => {
    const handleClickOutside = () => {
      setOpenActionMenuId(null);
      setIsColumnVisibilityOpen(false);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const filteredClients = useMemo(() => {
    const matched = clients.filter((c) => {
      const term = searchTerm.toLowerCase();
      const matchSearch =
        (c.CodigoContacto || '').toLowerCase().includes(term) ||
        (c.Nombre || '').toLowerCase().includes(term) ||
        (c.NombreEmpresa || '').toLowerCase().includes(term) ||
        (c.RazonSocial || '').toLowerCase().includes(term) ||
        (c.NIT || '').toLowerCase().includes(term) ||
        (c.Movil || '').toLowerCase().includes(term) ||
        (c.Email || '').toLowerCase().includes(term);

      if (!matchSearch) return false;

      if (filterTipoContacto !== 'ALL' && c.TipoContacto !== filterTipoContacto) return false;
      if (filterDocType === 'WITH_NIT' && (c.NIT === '0' || !c.NIT)) return false;
      if (filterDocType === 'WITHOUT_NIT' && c.NIT !== '0' && c.NIT) return false;
      if (filterLoyaltyTier !== 'ALL' && (c.NivelLealtad || 'Estandar') !== filterLoyaltyTier) return false;

      return true;
    });
    return sortClientsConsistently(matched);
  }, [clients, searchTerm, filterDocType, filterTipoContacto, filterLoyaltyTier]);

  const totalPages = Math.ceil(filteredClients.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentClients = filteredClients.slice(startIndex, startIndex + itemsPerPage);

  const generateNextContactCode = () => {
    const nextNum = 462 + clients.length;
    return `CO0${nextNum}`;
  };

  const handleOpenAddModal = () => {
    setFormData({
      ...initialFormState,
      CodigoContacto: generateNextContactCode(),
      Movil: '0'
    });
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (clie, e) => {
    e.stopPropagation();
    setSelectedClient(clie);
    const tier = clie.NivelLealtad || 'Estandar';
    const tierObj = LOYALTY_TIERS[tier] || LOYALTY_TIERS.Estandar;
    const docType = clie.TipoDocumentoSIAT || 'NIT - NÚMERO DE IDENTIFICACIÓN TRIBUTARIA';
    const parsedCi = isCiDocumentType(docType)
      ? parseClientCi(clie.NIT)
      : { numero: clie.NIT || '', tieneComplemento: false, complemento: '' };

    setFormData({
      TipoContacto: clie.TipoContacto || (clie.NombreEmpresa ? 'Empresa' : 'Individual'),
      CodigoContacto: clie.CodigoContacto || '',
      NombreEmpresa: clie.NombreEmpresa || '',
      Prefijo: clie.Prefijo || '',
      Nombres: clie.Nombres || clie.Nombre || '',
      SegundoNombre: clie.SegundoNombre || '',
      Apellidos: clie.Apellidos || '',
      Movil: clie.Movil || clie.Telefono || '0',
      TelefonoAlternativo: clie.TelefonoAlternativo || '',
      LineaFija: clie.LineaFija || '',
      Email: clie.Email || '',
      FechaNacimiento: clie.FechaNacimiento || '',
      AsignadoA: clie.AsignadoA || '',
      RazonSocial: clie.RazonSocial || '',
      TipoDocumentoSIAT: docType,
      NIT: parsedCi.numero,
      TieneComplemento: parsedCi.tieneComplemento,
      CIComplemento: parsedCi.complemento,
      Direccion: clie.Direccion || '',
      Ciudad: clie.Ciudad || 'Cochabamba',
      NivelLealtad: tier,
      DescuentoPorcentaje: clie.DescuentoPorcentaje !== undefined ? clie.DescuentoPorcentaje : tierObj.discount,
      TotalComprasAcumulado: clie.TotalComprasAcumulado || 0
    });
    setFormError('');
    setIsEditModalOpen(true);
    setOpenActionMenuId(null);
  };

  const handleOpenViewModal = (clie, e) => {
    e.stopPropagation();
    setSelectedClient(clie);
    setIsViewModalOpen(true);
    setOpenActionMenuId(null);
  };

  const handleOpenDeleteModal = (clie, e) => {
    e.stopPropagation();
    setSelectedClient(clie);
    setIsDeleteModalOpen(true);
    setOpenActionMenuId(null);
  };

  // Manejadores de campos de nombres individuales y de empresa
  const handleIndividualNameChange = (field, val) => {
    const cleanVal = field === 'Prefijo' ? sanitizePrefijo(val) : sanitizeLettersOnly(val);
    setFormData((prev) => ({ ...prev, [field]: cleanVal }));
  };

  const handleCompanyNameChange = (val) => {
    setFormData((prev) => ({ ...prev, NombreEmpresa: val }));
  };

  // Construir nombre principal legible
  const buildDisplayName = (data) => {
    if (data.TipoContacto === 'Empresa' && data.NombreEmpresa.trim()) {
      return data.NombreEmpresa.trim();
    }
    const parts = [data.Prefijo, data.Nombres, data.SegundoNombre, data.Apellidos].filter(Boolean);
    if (parts.length > 0) return parts.join(' ').trim();
    if (data.RazonSocial.trim()) return data.RazonSocial.trim();
    if (data.NombreEmpresa.trim()) return data.NombreEmpresa.trim();
    return 'CLIENTE SIN NOMBRE';
  };

  const validateAndBuildClientPayload = (data) => {
    const lettersOnlyRegex = /^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/;
    const prefijoRegex = /^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ.\s]+$/;
    const boliviaPhoneRegex = /^[23467][0-9]{6,7}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const prefijo = data.Prefijo.trim();
    const nombres = data.Nombres.trim();
    const segundoNombre = data.SegundoNombre.trim();
    const apellidos = data.Apellidos.trim();
    const nombreEmpresa = data.NombreEmpresa.trim();
    const razonSocial = data.RazonSocial.trim();

    if (data.TipoContacto === 'Empresa') {
      if (nombreEmpresa.length < 3) {
        return { error: 'El Nombre de la empresa es obligatorio y debe tener al menos 3 caracteres.' };
      }
    } else {
      if (!nombres || nombres.length < 3 || !lettersOnlyRegex.test(nombres)) {
        return { error: 'El campo "Nombres" es obligatorio, solo acepta letras y debe tener al menos 3 caracteres.' };
      }
    }

    if (prefijo && (!prefijoRegex.test(prefijo) || prefijo.replace(/\./g, '').trim().length < 2)) {
      return { error: 'El prefijo solo debe contener letras (mínimo 2 caracteres, ej. Sr., Sra.).' };
    }
    if (segundoNombre && (!lettersOnlyRegex.test(segundoNombre) || segundoNombre.length < 3)) {
      return { error: 'El segundo nombre solo acepta letras y debe tener al menos 3 caracteres.' };
    }
    if (apellidos && (!lettersOnlyRegex.test(apellidos) || apellidos.length < 3)) {
      return { error: 'Los apellidos solo aceptan letras y deben tener al menos 3 caracteres.' };
    }
    if (razonSocial && razonSocial.length < 3) {
      return { error: 'La razón social para comprobante de venta debe tener al menos 3 caracteres.' };
    }

    const movil = data.Movil.trim();
    if (!movil) {
      return { error: 'El campo "Móvil cliente" es obligatorio (ingrese 0 si no proporciona número).' };
    }
    if (movil !== '0' && !boliviaPhoneRegex.test(movil)) {
      return { error: 'El móvil del cliente debe contener 7 u 8 dígitos válidos de Bolivia (ej. 70012345) o 0.' };
    }

    const altPhone = data.TelefonoAlternativo.trim();
    if (altPhone && altPhone !== '0' && !boliviaPhoneRegex.test(altPhone)) {
      return { error: 'El contacto alternativo debe contener 7 u 8 dígitos válidos sin letras.' };
    }

    const lineaFija = data.LineaFija.trim();
    if (lineaFija && lineaFija !== '0' && !boliviaPhoneRegex.test(lineaFija)) {
      return { error: 'La línea fija debe contener 7 u 8 dígitos válidos sin letras.' };
    }

    const email = data.Email.trim();
    if (email && !emailRegex.test(email)) {
      return { error: 'Por favor ingrese un correo electrónico válido (ej. cliente@correo.com).' };
    }

    const rawDoc = data.NIT.trim();
    let resolvedNIT = '0';

    if (isCiDocumentType(data.TipoDocumentoSIAT)) {
      if (data.TieneComplemento && (!rawDoc || rawDoc === '0')) {
        return { error: 'Debe ingresar el número de CI antes de agregar un complemento.' };
      }
      if (rawDoc && rawDoc !== '0') {
        if (!/^[1-9][0-9]{4,9}$/.test(rawDoc)) {
          return { error: 'El número de CI debe contener solo números (entre 5 y 10 dígitos).' };
        }
        if (data.TieneComplemento && !/^[0-9A-Z]{2}$/.test(data.CIComplemento.trim())) {
          return { error: 'El complemento del CI debe tener exactamente 2 caracteres alfanuméricos (ej. 1A, 2B).' };
        }
        resolvedNIT = buildClientCi(rawDoc, data.TieneComplemento, data.CIComplemento);
      }
    } else if (isNitDocumentType(data.TipoDocumentoSIAT)) {
      if (rawDoc && rawDoc !== '0' && !/^[0-9]{5,12}$/.test(rawDoc)) {
        return { error: 'El NIT debe contener solo números (entre 5 y 12 dígitos, ej. 280376027).' };
      }
      resolvedNIT = rawDoc || '0';
    } else if (rawDoc && rawDoc !== '0') {
      if (!/^[a-zA-Z0-9-]{5,20}$/.test(rawDoc)) {
        return { error: 'El número de documento debe tener al menos 5 caracteres alfanuméricos válidos.' };
      }
      resolvedNIT = rawDoc.toUpperCase();
    }

    const rawDiscount = parseFloat(data.DescuentoPorcentaje);
    if (!isNaN(rawDiscount) && (rawDiscount < 0 || rawDiscount > 100)) {
      return { error: 'El porcentaje de descuento debe estar entre 0% y 100%.' };
    }
    const validDiscount = Math.min(100, Math.max(0, isNaN(rawDiscount) ? 0 : rawDiscount));

    const cleanData = {
      ...data,
      Prefijo: prefijo,
      Nombres: nombres,
      SegundoNombre: segundoNombre,
      Apellidos: apellidos,
      NombreEmpresa: nombreEmpresa,
      Movil: movil,
      TelefonoAlternativo: altPhone,
      LineaFija: lineaFija,
      Email: email
    };
    const displayName = buildDisplayName(cleanData);
    const resolvedRazonSocial = razonSocial ? razonSocial.toUpperCase() : displayName.toUpperCase();

    return {
      payload: {
        ...cleanData,
        Nombre: displayName,
        RazonSocial: resolvedRazonSocial,
        NIT: resolvedNIT,
        NivelLealtad: data.NivelLealtad || 'Estandar',
        DescuentoPorcentaje: validDiscount,
        TotalComprasAcumulado: parseFloat(data.TotalComprasAcumulado) || 0
      }
    };
  };

  const handleCreateClient = async (e) => {
    e.preventDefault();
    const result = validateAndBuildClientPayload(formData);
    if (result.error) {
      setFormError(result.error);
      return;
    }

    const normalizedNit = String(result.payload.NIT || '').trim().toUpperCase();
    if (normalizedNit && normalizedNit !== '0') {
      const duplicate = clients.find(
        (c) => String(c.NIT || c.nit || '').trim().toUpperCase() === normalizedNit
      );
      if (duplicate) {
        setFormError(`Ya existe un cliente registrado con el NIT / CI "${normalizedNit}" (${duplicate.Nombre || duplicate.RazonSocial}).`);
        return;
      }
    }

    try {
      const response = await createClient(result.payload);
      const dbSaved = response?.client || {};
      const finalId = dbSaved.ClienteID || Date.now();
      const customCode = formData.CodigoContacto.trim();
      const resolvedCode = dbSaved.CodigoContacto || customCode || generateNextContactCode();

      const newClient = {
        ...result.payload,
        ...dbSaved,
        ClienteID: finalId,
        Prefijo: result.payload.Prefijo,
        Nombres: result.payload.TipoContacto === 'Empresa' ? '' : result.payload.Nombres,
        SegundoNombre: result.payload.TipoContacto === 'Empresa' ? '' : result.payload.SegundoNombre,
        Apellidos: result.payload.TipoContacto === 'Empresa' ? '' : result.payload.Apellidos,
        Nombre: result.payload.Nombre,
        TipoDocumentoSIAT: result.payload.TipoDocumentoSIAT,
        TelefonoAlternativo: result.payload.TelefonoAlternativo,
        LineaFija: result.payload.LineaFija,
        FechaNacimiento: result.payload.FechaNacimiento,
        AsignadoA: result.payload.AsignadoA,
        Direccion: result.payload.Direccion,
        Ciudad: result.payload.Ciudad,
        CodigoContacto: resolvedCode,
        createdAt: new Date().toISOString()
      };

      persistClients(sortClientsConsistently([newClient, ...clients]));
      triggerToast(`¡Cliente "${result.payload.Nombre}" guardado en base de datos!`);
      setIsAddModalOpen(false);
    } catch (err) {
      setFormError(err.response?.data?.message || 'No se pudo registrar el cliente en la base de datos.');
    }
  };

  const handleUpdateClient = async (e) => {
    e.preventDefault();
    const result = validateAndBuildClientPayload(formData);
    if (result.error) {
      setFormError(result.error);
      return;
    }

    const normalizedNit = String(result.payload.NIT || '').trim().toUpperCase();
    if (normalizedNit && normalizedNit !== '0') {
      const duplicate = clients.find(
        (c) =>
          c.ClienteID !== selectedClient.ClienteID &&
          String(c.NIT || c.nit || '').trim().toUpperCase() === normalizedNit
      );
      if (duplicate) {
        setFormError(`Ya existe otro cliente registrado con el NIT / CI "${normalizedNit}" (${duplicate.Nombre || duplicate.RazonSocial}).`);
        return;
      }
    }

    if (isWalkInGeneralClient(selectedClient)) {
      const updatedWalkIn = clients.map((c) =>
        c.ClienteID === selectedClient.ClienteID ? { ...c, ...result.payload } : c
      );
      persistClients(sortClientsConsistently(updatedWalkIn));
      triggerToast(`¡Cliente "${result.payload.Nombre}" actualizado!`);
      setIsEditModalOpen(false);
      return;
    }

    try {
      const isLocalPending = Number(selectedClient.ClienteID) >= 1000000000000;
      const response = isLocalPending
        ? await createClient(result.payload)
        : await updateClient(selectedClient.ClienteID, result.payload);
      const dbSaved = response?.client || {};

      const updatedClients = clients.map((c) => {
        if (c.ClienteID === selectedClient.ClienteID) {
          return {
            ...c,
            ...result.payload,
            ...dbSaved,
            ClienteID: dbSaved.ClienteID || c.ClienteID,
            Prefijo: result.payload.Prefijo,
            Nombres: result.payload.TipoContacto === 'Empresa' ? '' : result.payload.Nombres,
            SegundoNombre: result.payload.TipoContacto === 'Empresa' ? '' : result.payload.SegundoNombre,
            Apellidos: result.payload.TipoContacto === 'Empresa' ? '' : result.payload.Apellidos,
            Nombre: result.payload.Nombre,
            TipoDocumentoSIAT: result.payload.TipoDocumentoSIAT,
            TelefonoAlternativo: result.payload.TelefonoAlternativo,
            LineaFija: result.payload.LineaFija,
            FechaNacimiento: result.payload.FechaNacimiento,
            AsignadoA: result.payload.AsignadoA,
            Direccion: result.payload.Direccion,
            Ciudad: result.payload.Ciudad,
            CodigoContacto: formData.CodigoContacto.trim() || dbSaved.CodigoContacto || c.CodigoContacto
          };
        }
        return c;
      });

      persistClients(sortClientsConsistently(updatedClients));
      triggerToast(`¡Cliente "${result.payload.Nombre}" actualizado permanentemente!`);
      setIsEditModalOpen(false);
    } catch (err) {
      setFormError(err.response?.data?.message || 'No se pudo actualizar el cliente en la base de datos.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedClient) return;
    if (isWalkInGeneralClient(selectedClient)) {
      triggerToast('No se puede eliminar el Cliente General por defecto de mostrador.', 'error');
      setIsDeleteModalOpen(false);
      return;
    }

    try {
      if (Number(selectedClient.ClienteID) < 1000000000000) {
        await deleteClient(selectedClient.ClienteID);
      }
      const updated = clients.filter((c) => c.ClienteID !== selectedClient.ClienteID);
      persistClients(updated);
      triggerToast('Cliente eliminado permanentemente de la base de datos.');
      setIsDeleteModalOpen(false);
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Error al eliminar el cliente de la base de datos.', 'error');
      setIsDeleteModalOpen(false);
    }
  };

  const exportClientsExcel = () => {
    if (filteredClients.length === 0) {
      triggerToast('No hay clientes para exportar.', 'error');
      return;
    }
    const headers = [
      'ID Contacto',
      'Tipo',
      'Nivel Lealtad',
      'Nombre / Empresa',
      'Razón Social (Comprobante)',
      'Tipo Documento',
      'NIT / CI',
      'Móvil / Teléfono',
      'Email',
      'Descuento %',
      'Total Compras (Bs.)',
      'Fecha Registro'
    ];

    const rows = filteredClients.map(c => [
      c.CodigoContacto || `CLI-${c.ClienteID}`,
      c.TipoContacto || (c.NombreEmpresa ? 'Empresa' : 'Individual'),
      c.NivelLealtad || 'Estandar',
      c.Nombre || c.NombreEmpresa || '',
      c.RazonSocial || c.Nombre || '',
      c.TipoDocumentoSIAT || 'NIT',
      c.NIT || '0',
      c.Movil || c.Telefono || '0',
      c.Email || '',
      `${c.DescuentoPorcentaje || 0}%`,
      parseFloat(c.TotalComprasAcumulado || 0).toFixed(2),
      c.createdAt ? new Date(c.createdAt).toLocaleDateString('es-BO') : '—'
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(row => row.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Clientes_Comprobantes_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast('Listado de clientes exportado a Excel exitosamente.');
  };

  const buildClientsPdfDoc = () => {
    const doc = new jsPDF({
      orientation: 'landscape',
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

    // Encabezado Corporativo C&C Ferretería (Landscape: 297mm ancho)
    doc.setFillColor(18, 21, 28); // #12151c
    doc.rect(0, 0, 297, 24, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(245, 158, 11); // Amber-500
    doc.text('C&C FERRETERÍA — CASA Y CONSTRUCCIÓN', 14, 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(212, 212, 216); // zinc-300
    doc.text('LISTADO OFICIAL DE CLIENTES Y DATOS DE COMPROBANTE', 14, 17);

    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170); // zinc-400
    doc.text(`Fecha de emisión: ${todayStr} ${timeStr}`, 283, 10, { align: 'right' });
    doc.text(`Total clientes: ${filteredClients.length} registros`, 283, 17, { align: 'right' });

    const tableBody = filteredClients.map((c, idx) => {
      const isCompany = c.TipoContacto === 'Empresa' || !!c.NombreEmpresa;
      const tierKey = c.NivelLealtad || 'Estandar';
      const tier = LOYALTY_TIERS[tierKey] || LOYALTY_TIERS.Estandar;

      return [
        (idx + 1).toString(),
        c.CodigoContacto || `CLI-${c.ClienteID}`,
        isCompany ? 'EMPRESA' : 'INDIVIDUAL',
        tier.name.toUpperCase(),
        (c.Nombre || c.NombreEmpresa || '').toUpperCase(),
        (c.RazonSocial || c.Nombre || '').toUpperCase(),
        c.NIT || '0',
        c.Movil || c.Telefono || '0',
        c.Email || '—',
        formatDate(c.createdAt)
      ];
    });

    autoTable(doc, {
      startY: 28,
      margin: { left: 14, right: 14, bottom: 15 },
      head: [['#', 'ID CONTACTO', 'TIPO', 'NIVEL', 'NOMBRE / EMPRESA', 'RAZÓN SOCIAL', 'NIT / CI', 'MÓVIL / TELF.', 'EMAIL', 'AÑADIDO']],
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
        1: { halign: 'center', cellWidth: 20 },
        2: { halign: 'center', cellWidth: 20 },
        3: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
        4: { halign: 'left', cellWidth: 48 },
        5: { halign: 'left', cellWidth: 48 },
        6: { halign: 'center', fontStyle: 'bold', cellWidth: 24 },
        7: { halign: 'center', cellWidth: 22 },
        8: { halign: 'left', cellWidth: 37 },
        9: { halign: 'center', cellWidth: 20 }
      },
      didDrawPage: (data) => {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(7.5);
        doc.setTextColor(120, 120, 120);
        doc.text(
          `C&C Ferretería — Sistema de Gestión Comercial • Página ${data.pageNumber} de ${pageCount}`,
          14,
          200
        );
      }
    });

    return doc;
  };

  const exportClientsPdf = () => {
    if (filteredClients.length === 0) {
      triggerToast('No hay clientes para exportar.', 'error');
      return;
    }
    const doc = buildClientsPdfDoc();
    const fileDate = new Date().toISOString().slice(0, 10);
    doc.save(`Clientes_Comprobantes_${fileDate}.pdf`);
    triggerToast('Reporte PDF de clientes generado exitosamente.');
  };

  const printClientsPdf = () => {
    if (filteredClients.length === 0) {
      triggerToast('No hay clientes para imprimir.', 'error');
      return;
    }
    const doc = buildClientsPdfDoc();
    doc.autoPrint();
    const blobUrl = doc.output('bloburl');
    const printWin = window.open(blobUrl, '_blank');
    if (!printWin) {
      triggerToast('Permite las ventanas emergentes para abrir la vista de impresión.', 'error');
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '01/09/2026';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return '01/09/2026';
    }
  };

  const toggleColumn = (key) => {
    setVisibleColumns(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Componente del Formulario reutilizable en Crear y Editar
  const renderClientFormFields = () => (
    <div className="space-y-4 text-xs">
      {formError && (
        <div className="p-3 bg-red-500/10 border border-red-500/25 text-red-400 rounded-xl font-bold flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{formError}</span>
        </div>
      )}

      {/* Fila 1: Tipo de Contacto | Tipo (Individual vs Empresa) | ID de Contacto */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#0c0e12] p-3.5 rounded-xl border border-zinc-800/80">
        <div>
          <label className="block text-zinc-400 font-bold mb-1">Tipo de Contacto:</label>
          <div className="flex items-center gap-1.5 px-3 py-2 bg-[#12151c] border border-zinc-800 rounded-lg text-zinc-200 font-semibold">
            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span>Clientes</span>
          </div>
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">Tipo:</label>
          <div className="flex items-center gap-4 py-2">
            <label className="flex items-center gap-1.5 text-zinc-200 cursor-pointer font-semibold">
              <input
                type="radio"
                name="TipoContacto"
                value="Individual"
                checked={formData.TipoContacto === 'Individual'}
                onChange={() => setFormData({ ...formData, TipoContacto: 'Individual' })}
                className="w-4 h-4 accent-amber-500 bg-[#12151c] border-zinc-700 focus:ring-0 cursor-pointer"
              />
              <span>Individual</span>
            </label>
            <label className="flex items-center gap-1.5 text-zinc-200 cursor-pointer font-semibold">
              <input
                type="radio"
                name="TipoContacto"
                value="Empresa"
                checked={formData.TipoContacto === 'Empresa'}
                onChange={() => setFormData({ ...formData, TipoContacto: 'Empresa' })}
                className="w-4 h-4 accent-amber-500 bg-[#12151c] border-zinc-700 focus:ring-0 cursor-pointer"
              />
              <span>Empresa</span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">ID de contacto:</label>
          <input
            type="text"
            value={formData.CodigoContacto}
            onChange={(e) => setFormData({ ...formData, CodigoContacto: e.target.value })}
            placeholder="Dejar vacío para autogenerar"
            className="w-full bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>
      </div>

      {/* Condicional: Nombre de la Empresa (Solo si Tipo == 'Empresa') */}
      {formData.TipoContacto === 'Empresa' && (
        <div className="bg-amber-500/5 border border-amber-500/20 p-3 rounded-xl animate-fade-in">
          <label className="block text-amber-400 font-bold mb-1">Nombre de la empresa:*</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-amber-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </span>
            <input
              type="text"
              value={formData.NombreEmpresa}
              onChange={(e) => handleCompanyNameChange(e.target.value)}
              placeholder="Nombre de la empresa (Ej. PORTE ASESORIA Y CONFECCION S.R.L.)"
              className="w-full pl-9 pr-3 py-2 bg-[#0c0e12] border border-amber-500/30 rounded-lg text-zinc-100 font-bold outline-none focus:border-amber-500 uppercase transition-colors"
            />
          </div>
        </div>
      )}

      {/* Fila Nombres: Prefijo | Nombres:* | Segundo nombre | Apellidos */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-zinc-400 font-bold mb-1">Prefijo:</label>
          <input
            type="text"
            value={formData.Prefijo}
            onChange={(e) => handleIndividualNameChange('Prefijo', e.target.value)}
            placeholder="Señor, señora, señorita..."
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">
            Nombres:{formData.TipoContacto === 'Individual' && <span className="text-amber-400">*</span>}
          </label>
          <input
            type="text"
            value={formData.Nombres}
            onChange={(e) => handleIndividualNameChange('Nombres', e.target.value)}
            placeholder="Nombres"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-semibold outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">Segundo nombre:</label>
          <input
            type="text"
            value={formData.SegundoNombre}
            onChange={(e) => handleIndividualNameChange('SegundoNombre', e.target.value)}
            placeholder="Segundo nombre"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">Apellidos:</label>
          <input
            type="text"
            value={formData.Apellidos}
            onChange={(e) => handleIndividualNameChange('Apellidos', e.target.value)}
            placeholder="Apellidos"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>
      </div>

      {/* Fila Contactos: Móvil cliente:* (Default 0) | Contacto alternativo | Línea fija | Email */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-zinc-400 font-bold mb-1">
            Móvil cliente:*
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={8}
            value={formData.Movil}
            onChange={(e) => setFormData({ ...formData, Movil: sanitizeDigitsOnly(e.target.value).slice(0, 8) })}
            placeholder="0"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-bold outline-none focus:border-amber-500/60 font-mono tabular-nums transition-colors"
          />
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">Contacto alternativo:</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={8}
            value={formData.TelefonoAlternativo}
            onChange={(e) => setFormData({ ...formData, TelefonoAlternativo: sanitizeDigitsOnly(e.target.value).slice(0, 8) })}
            placeholder="Número de 7 u 8 dígitos"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">Línea fija:</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={8}
            value={formData.LineaFija}
            onChange={(e) => setFormData({ ...formData, LineaFija: sanitizeDigitsOnly(e.target.value).slice(0, 8) })}
            placeholder="Ej. 4421234"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-mono tabular-nums outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>

        <div>
          <label className="block text-zinc-400 font-bold mb-1">Email:</label>
          <input
            type="email"
            value={formData.Email}
            onChange={(e) => setFormData({ ...formData, Email: e.target.value.replace(/\s/g, '') })}
            placeholder="correo@ejemplo.com"
            className="w-full bg-[#0c0e12] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-mono outline-none focus:border-amber-500/60 transition-colors"
          />
        </div>
      </div>

      {/* SECCIÓN COMPROBANTE DE VENTA */}
      <div className="p-3.5 bg-[#0c0e12] border border-zinc-800/80 rounded-xl space-y-3">
        <h4 className="font-extrabold text-zinc-200 text-xs flex items-center gap-1.5 uppercase tracking-wide">
          <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Datos para Comprobante de Venta
        </h4>

        <div>
          <label className="block text-zinc-300 font-bold mb-1">Razón social:</label>
          <input
            type="text"
            value={formData.RazonSocial}
            onChange={(e) => setFormData({ ...formData, RazonSocial: e.target.value.toUpperCase() })}
            placeholder="Razón social que figurará en el comprobante de venta (Ej. DANIEL RODRIGUEZ o PORTE ASESORIA Y CONFECCION S.R.L.)"
            className="w-full bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 font-bold outline-none focus:border-amber-500/60 uppercase tracking-wide transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-zinc-300 font-bold mb-1">Tipo de Documento de Identidad:</label>
            <select
              value={formData.TipoDocumentoSIAT}
              onChange={(e) => {
                const nextType = e.target.value;
                setFormData((prev) => ({
                  ...prev,
                  TipoDocumentoSIAT: nextType,
                  NIT: isCiDocumentType(nextType) ? sanitizeDigitsOnly(prev.NIT).slice(0, 10) : prev.NIT,
                  TieneComplemento: isCiDocumentType(nextType) ? prev.TieneComplemento : false,
                  CIComplemento: isCiDocumentType(nextType) ? prev.CIComplemento : ''
                }));
              }}
              className="w-full bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 outline-none focus:border-amber-500/60 font-semibold transition-colors"
            >
              {SIAT_DOC_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-zinc-300 font-bold mb-1">
              {getDocumentFieldLabel(formData.TipoDocumentoSIAT)}
            </label>
            <input
              type="text"
              inputMode={isCiDocumentType(formData.TipoDocumentoSIAT) ? 'numeric' : 'text'}
              maxLength={isCiDocumentType(formData.TipoDocumentoSIAT) ? 10 : 20}
              value={formData.NIT}
              onChange={(e) => {
                const raw = e.target.value;
                const clean = isCiDocumentType(formData.TipoDocumentoSIAT)
                  ? sanitizeDigitsOnly(raw).slice(0, 10)
                  : isNitDocumentType(formData.TipoDocumentoSIAT)
                  ? sanitizeNitFactura(raw)
                  : raw.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
                setFormData({ ...formData, NIT: clean });
              }}
              placeholder={getDocumentPlaceholder(formData.TipoDocumentoSIAT)}
              className="w-full bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-amber-400 font-mono tabular-nums font-bold outline-none focus:border-amber-500/60 transition-colors"
            />
          </div>
        </div>

        {isCiDocumentType(formData.TipoDocumentoSIAT) && (
          <div className="pt-1">
            <label className="flex items-center gap-2 text-zinc-300 font-bold mb-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.TieneComplemento}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    TieneComplemento: e.target.checked,
                    CIComplemento: e.target.checked ? prev.CIComplemento : ''
                  }))
                }
                className="w-3.5 h-3.5 accent-amber-500 cursor-pointer"
              />
              <span>Complemento (opcional):</span>
            </label>
            <input
              type="text"
              maxLength={2}
              disabled={!formData.TieneComplemento}
              value={formData.CIComplemento}
              onChange={(e) =>
                setFormData({ ...formData, CIComplemento: sanitizeComplemento(e.target.value) })
              }
              placeholder={formData.TieneComplemento ? 'Ej. 2B' : 'Marque para habilitar (2 caracteres)'}
              className="w-full sm:w-56 bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-amber-400 font-mono tabular-nums font-bold uppercase outline-none focus:border-amber-500/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            />
          </div>
        )}
      </div>

      {/* SECCIÓN PROGRAMA DE LEALTAD Y DESCUENTOS */}
      <div className="p-3.5 bg-[#0c0e12] border border-amber-500/25 rounded-xl space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-extrabold text-amber-400 text-xs flex items-center gap-1.5 uppercase tracking-wide">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
            Programa de Lealtad e Incentivos
          </h4>
          <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-lg">
            Descuento automático en POS y Tienda
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-zinc-300 font-bold mb-1">Nivel de Fidelidad:</label>
            <select
              value={formData.NivelLealtad || 'Estandar'}
              onChange={(e) => {
                const tierKey = e.target.value;
                const tier = LOYALTY_TIERS[tierKey] || LOYALTY_TIERS.Estandar;
                setFormData((prev) => ({
                  ...prev,
                  NivelLealtad: tierKey,
                  DescuentoPorcentaje: tier.discount,
                  TotalComprasAcumulado: tier.minSpend || 0
                }));
              }}
              className="w-full bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 outline-none focus:border-amber-500/60 font-semibold transition-colors"
            >
              <option value="Estandar">Bronce (0% Dcto)</option>
              <option value="Frecuente">Plata (3% Dcto)</option>
              <option value="Constructor">Oro (6% Dcto)</option>
              <option value="Mayorista">Diamante (10% Dcto)</option>
            </select>
          </div>

          <div>
            <label className="block text-zinc-300 font-bold mb-1">Descuento Asignado (%):</label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                value={formData.DescuentoPorcentaje ?? 0}
                onChange={(e) => setFormData({ ...formData, DescuentoPorcentaje: parseFloat(e.target.value) || 0 })}
                className="w-full bg-[#12151c] border border-zinc-800 rounded-lg px-3 py-2 text-emerald-400 font-mono tabular-nums font-bold outline-none focus:border-emerald-500 pr-8 transition-colors"
              />
              <span className="absolute right-3 top-2 text-zinc-500 font-bold font-mono">%</span>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-zinc-400 bg-[#12151c] p-2.5 rounded-lg border border-zinc-800/80 flex items-center justify-between">
          <span>Histórico de compras acumulado:</span>
          <span className="font-extrabold text-zinc-100 font-mono tabular-nums">
            Bs. {parseFloat(formData.TotalComprasAcumulado || 0).toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-[#0c0e12] text-zinc-100 min-h-screen font-sans flex w-full max-w-full overflow-x-hidden">
      <Sidebar activeItem="clientes" />

      <main className={`flex-1 min-w-0 w-full transition-[margin-left] duration-220 ease-out-expo ml-0 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'} min-h-screen bg-[#0c0e12] flex flex-col overflow-x-hidden`}>
        <Topbar />

        <div className="p-6 md:p-8 max-w-[1920px] w-full mx-auto space-y-6 flex-1 min-w-0">
          {/* Encabezado */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-baseline gap-3">
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-100" style={{ textWrap: "balance" }}>
                Clientes
              </h1>
              <span className="text-zinc-400 text-sm font-medium">
                Administra tus Clientes y datos para Comprobante de Venta
              </span>
            </div>

            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl shadow-sm transition-colors duration-150 btn-press text-sm cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Añadir Cliente</span>
            </button>
          </div>

          {/* Tarjeta Filtros Colapsables */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl overflow-hidden">
            <button
              onClick={() => setIsFiltersOpen(!isFiltersOpen)}
              className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm text-zinc-200 hover:bg-zinc-900/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Filtros de Segmentación</span>
              </div>
              <svg
                className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ease-out-expo ${isFiltersOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isFiltersOpen && (
              <div className="p-5 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-4 gap-4 bg-[#0c0e12]/60 animate-fade-in text-xs">
                <div>
                  <label className="block text-zinc-400 font-semibold mb-1.5">Tipo de cliente:</label>
                  <select
                    value={filterTipoContacto}
                    onChange={(e) => { setFilterTipoContacto(e.target.value); setCurrentPage(1); }}
                    className="w-full bg-[#12151c] border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 font-medium outline-none focus:border-amber-500/60 transition-colors"
                  >
                    <option value="ALL">Todos (Individual y Empresa)</option>
                    <option value="Individual">Individual</option>
                    <option value="Empresa">Empresa</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 font-semibold mb-1.5">Tipo de documento:</label>
                  <select
                    value={filterDocType}
                    onChange={(e) => { setFilterDocType(e.target.value); setCurrentPage(1); }}
                    className="w-full bg-[#12151c] border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 font-medium outline-none focus:border-amber-500/60 transition-colors"
                  >
                    <option value="ALL">Todos los documentos</option>
                    <option value="WITH_NIT">Con NIT / CI (Comprobante)</option>
                    <option value="WITHOUT_NIT">Sin NIT / Mostrador (0)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 font-semibold mb-1.5">Programa de Lealtad:</label>
                  <select
                    value={filterLoyaltyTier}
                    onChange={(e) => { setFilterLoyaltyTier(e.target.value); setCurrentPage(1); }}
                    className="w-full bg-[#12151c] border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 font-medium outline-none focus:border-amber-500/60 transition-colors"
                  >
                    <option value="ALL">Todos los niveles</option>
                    <option value="Estandar">Bronce (0%)</option>
                    <option value="Frecuente">Plata (3%)</option>
                    <option value="Constructor">Oro (6%)</option>
                    <option value="Mayorista">Diamante (10%)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    onClick={() => { setFilterDocType('ALL'); setFilterTipoContacto('ALL'); setFilterLoyaltyTier('ALL'); setSearchTerm(''); }}
                    className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl transition-colors duration-150 btn-press cursor-pointer"
                  >
                    Limpiar Filtros
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Tarjeta Principal: Todos sus Clientes */}
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl p-6 shadow-lg space-y-5 min-w-0 w-full">
            <h2 className="text-lg font-bold text-zinc-100 tracking-tight">
              Todos sus Clientes
            </h2>

            {/* Barra de Herramientas */}
            <div className="flex flex-col xl:flex-row gap-4 items-stretch xl:items-center justify-between">
              {/* Mostrar entradas */}
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 flex-shrink-0">
                <span>Mostrar</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                  className="bg-[#0c0e12] border border-zinc-800 rounded-xl px-3 py-1.5 text-zinc-100 text-xs font-mono tabular-nums font-bold outline-none cursor-pointer focus:border-amber-500/60 transition-colors"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span>entradas</span>
              </div>

              {/* Botones de Exportación */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  onClick={exportClientsExcel}
                  title="Descargar listado de clientes en formato Excel"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 rounded-lg text-zinc-300 hover:text-zinc-100 font-medium transition-colors duration-150 btn-press cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Exportar a Excel
                </button>

                <button
                  onClick={printClientsPdf}
                  title="Imprimir reporte oficial de clientes"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 rounded-lg text-zinc-300 hover:text-zinc-100 font-medium transition-colors duration-150 btn-press cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  Impresión
                </button>

                {/* Dropdown Visibilidad */}
                <div className="relative">
                  <button
                    onClick={(e) => { e.stopPropagation(); setIsColumnVisibilityOpen(!isColumnVisibilityOpen); }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 rounded-lg text-zinc-300 hover:text-zinc-100 font-medium transition-colors duration-150 btn-press cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    Visibilidad de columna
                  </button>

                  {isColumnVisibilityOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 mt-2 w-52 bg-[#12151c] border border-zinc-800 rounded-xl shadow-2xl p-3 z-50 space-y-1.5 text-xs origin-top-right animate-dropdown-in"
                    >
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-2">Columnas visibles</span>
                      {Object.keys(visibleColumns).map((colKey) => (
                        <label key={colKey} className="flex items-center gap-2 text-zinc-300 hover:text-zinc-100 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns[colKey]}
                            onChange={() => toggleColumn(colKey)}
                            className="rounded border-zinc-700 bg-[#0c0e12] accent-amber-500"
                          />
                          <span className="capitalize">{colKey.replace(/([A-Z])/g, ' $1')}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={exportClientsPdf}
                  title="Generar y descargar documento PDF vectorial oficial"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 rounded-lg text-zinc-300 hover:text-zinc-100 font-medium transition-colors duration-150 btn-press cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-rose-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Exportar a PDF
                </button>
              </div>

              {/* Buscador */}
              <div className="relative w-full sm:w-64 flex-shrink-0">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="Buscar por cliente, NIT, email..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-9 pr-3 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-xl focus:border-amber-500/60 text-xs text-zinc-100 outline-none transition-colors"
                />
              </div>
            </div>

            {/* Tabla DataTable */}
            <div className="border border-zinc-800/80 rounded-xl overflow-hidden bg-[#0c0e12]/50 w-full">
              <div className="overflow-x-auto w-full custom-scrollbar">
                <table className="w-full text-xs text-left text-zinc-300 min-w-[1000px]">
                  <thead className="uppercase bg-[#0c0e12] text-zinc-400 border-b border-zinc-800/80 text-[11px] whitespace-nowrap">
                    <tr>
                      {visibleColumns.accion && <th className="px-4 py-3.5 font-bold">Acción</th>}
                      {visibleColumns.codigoContacto && <th className="px-4 py-3.5 font-bold">ID Contacto</th>}
                      {visibleColumns.tipo && <th className="px-4 py-3.5 font-bold">Tipo</th>}
                      {visibleColumns.programaLealtad && <th className="px-4 py-3.5 font-bold text-amber-400">Nivel Lealtad</th>}
                      {visibleColumns.nombre && <th className="px-4 py-3.5 font-bold">Nombre / Empresa</th>}
                      {visibleColumns.razonSocial && <th className="px-4 py-3.5 font-bold">Razón Social (Comprobante)</th>}
                      {visibleColumns.nit && <th className="px-4 py-3.5 font-bold">NIT / CI</th>}
                      {visibleColumns.email && <th className="px-4 py-3.5 font-bold">Email</th>}
                      {visibleColumns.telefono && <th className="px-4 py-3.5 font-bold">Móvil / Teléfono</th>}
                      {visibleColumns.añadido && <th className="px-4 py-3.5 font-bold">Añadido</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {currentClients.length > 0 ? (
                      currentClients.map((clie) => {
                        const isActionOpen = openActionMenuId === clie.ClienteID;
                        const isCompany = clie.TipoContacto === 'Empresa' || !!clie.NombreEmpresa;
                        const tierKey = clie.NivelLealtad || 'Estandar';
                        const tier = LOYALTY_TIERS[tierKey] || LOYALTY_TIERS.Estandar;
                        const discountVal = clie.DescuentoPorcentaje !== undefined ? parseFloat(clie.DescuentoPorcentaje) : tier.discount;

                        return (
                          <tr key={clie.ClienteID} className="hover:bg-zinc-900/50 transition-colors whitespace-nowrap">
                            {visibleColumns.accion && (
                              <td className="px-4 py-3 relative">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenActionMenuId(isActionOpen ? null : clie.ClienteID);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-bold text-[11px] rounded-md transition-colors duration-150 btn-press cursor-pointer"
                                >
                                  <span>Acciones</span>
                                  <svg className="w-3 h-3 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </button>

                                {isActionOpen && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute left-4 top-10 w-40 bg-[#12151c] border border-zinc-800 rounded-xl shadow-2xl py-1.5 z-50 origin-top-left animate-dropdown-in"
                                  >
                                    <button
                                      onClick={(e) => handleOpenViewModal(clie, e)}
                                      className="w-full text-left px-4 py-2 text-xs text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800/80 flex items-center gap-2 transition-colors cursor-pointer"
                                    >
                                      <svg className="w-4 h-4 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                      </svg>
                                      Ver Detalles
                                    </button>
                                    <button
                                      onClick={(e) => handleOpenEditModal(clie, e)}
                                      className="w-full text-left px-4 py-2 text-xs text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800/80 flex items-center gap-2 transition-colors cursor-pointer"
                                    >
                                      <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                      </svg>
                                      Editar
                                    </button>
                                    <button
                                      onClick={(e) => handleOpenDeleteModal(clie, e)}
                                      className="w-full text-left px-4 py-2 text-xs text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors cursor-pointer"
                                    >
                                      <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                      </svg>
                                      Eliminar
                                    </button>
                                  </div>
                                )}
                              </td>
                            )}
                            {visibleColumns.codigoContacto && <td className="px-4 py-3 font-semibold text-zinc-200 font-mono tabular-nums">{clie.CodigoContacto || '—'}</td>}
                            {visibleColumns.tipo && (
                              <td className="px-4 py-3">
                                {isCompany ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                                    Empresa
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                                    Individual
                                  </span>
                                )}
                              </td>
                            )}
                            {visibleColumns.programaLealtad && (
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${tier.textClass}`}>
                                    {tier.badge}
                                  </span>
                                  {discountVal > 0 && (
                                    <span className="text-[10px] font-black font-mono tabular-nums text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-md">
                                      {discountVal}% OFF
                                    </span>
                                  )}
                                </div>
                              </td>
                            )}
                            {visibleColumns.nombre && (
                              <td className="px-4 py-3 font-bold text-zinc-100 uppercase">
                                {clie.Nombre || clie.NombreEmpresa || 'SIN NOMBRE'}
                              </td>
                            )}
                            {visibleColumns.razonSocial && (
                              <td className="px-4 py-3 text-zinc-300 uppercase font-semibold">
                                {clie.RazonSocial || 'SIN NOMBRE'}
                              </td>
                            )}
                            {visibleColumns.nit && (
                              <td className="px-4 py-3 text-amber-400 font-mono tabular-nums font-bold">
                                {clie.NIT || '0'}
                              </td>
                            )}
                            {visibleColumns.email && <td className="px-4 py-3 text-zinc-400 font-mono text-[11px]">{clie.Email || '—'}</td>}
                            {visibleColumns.telefono && <td className="px-4 py-3 text-zinc-300 font-mono tabular-nums">{clie.Movil || clie.Telefono || '0'}</td>}
                            {visibleColumns.añadido && <td className="px-4 py-3 text-zinc-400 font-mono tabular-nums">{formatDate(clie.createdAt)}</td>}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-zinc-500 font-semibold">
                          No se encontraron clientes registrados con estos filtros.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Paginación */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-zinc-400 pt-2">
              <div className="font-mono tabular-nums">
                Mostrando {filteredClients.length === 0 ? 0 : startIndex + 1} a {Math.min(startIndex + itemsPerPage, filteredClients.length)} de {filteredClients.length} entradas
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg hover:bg-zinc-800 text-zinc-300 disabled:opacity-40 transition-colors duration-150 btn-press cursor-pointer"
                >
                  Anterior
                </button>
                <button
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 bg-[#0c0e12] border border-zinc-800 rounded-lg hover:bg-zinc-800 text-zinc-300 disabled:opacity-40 transition-colors duration-150 btn-press cursor-pointer"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* MODAL AÑADIR (Agregar un nuevo contacto) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl p-6 space-y-4 my-8 animate-modal-in">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <h3 className="font-extrabold text-lg text-zinc-100 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                Agregar un nuevo contacto
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="space-y-4">
              {renderClientFormFields()}

              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl shadow-sm text-xs transition-colors duration-150 btn-press cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR (Editar contacto) */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl p-6 space-y-4 my-8 animate-modal-in">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <h3 className="font-extrabold text-lg text-zinc-100 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Editar contacto: <span className="text-amber-400">{selectedClient?.Nombre}</span>
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateClient} className="space-y-4">
              {renderClientFormFields()}

              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl shadow-sm text-xs transition-colors duration-150 btn-press cursor-pointer"
                >
                  Actualizar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL VER DETALLES */}
      {isViewModalOpen && selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl p-6 space-y-4 animate-modal-in">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <h3 className="font-extrabold text-lg text-zinc-100 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Ficha de Contacto: {selectedClient.Nombre}
              </h3>
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-[#0c0e12] p-4 rounded-xl border border-zinc-800/80 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-zinc-500 block font-semibold">Tipo de Contacto:</span>
                  <span className="font-bold text-amber-400">{selectedClient.TipoContacto || 'Individual'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">ID Contacto:</span>
                  <span className="font-mono tabular-nums font-bold text-zinc-100">{selectedClient.CodigoContacto || '—'}</span>
                </div>
                {selectedClient.NombreEmpresa && (
                  <div className="col-span-2">
                    <span className="text-zinc-500 block font-semibold">Nombre de la Empresa:</span>
                    <span className="font-bold text-zinc-100 uppercase">{selectedClient.NombreEmpresa}</span>
                  </div>
                )}
                <div className="col-span-2">
                  <span className="text-zinc-500 block font-semibold">Razón Social para Comprobante de Venta:</span>
                  <span className="font-bold text-zinc-100 uppercase">{selectedClient.RazonSocial || 'SIN NOMBRE'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">Tipo Documento:</span>
                  <span className="font-semibold text-zinc-300">{selectedClient.TipoDocumentoSIAT || 'NIT'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">
                    {getDocumentFieldLabel(selectedClient.TipoDocumentoSIAT)}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-amber-400">{selectedClient.NIT || '0'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">Móvil / Celular:</span>
                  <span className="font-mono tabular-nums font-semibold text-zinc-300">{selectedClient.Movil || '0'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">Email:</span>
                  <span className="font-mono font-semibold text-zinc-300">{selectedClient.Email || '—'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">Ciudad:</span>
                  <span className="font-semibold text-zinc-300">{selectedClient.Ciudad || 'Cochabamba'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-semibold">Asignado a:</span>
                  <span className="font-semibold text-zinc-300">{selectedClient.AsignadoA || 'General'}</span>
                </div>

                {/* Resumen de Lealtad */}
                <div className="col-span-2 p-3 bg-[#12151c] rounded-xl border border-amber-500/25 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wide block">
                      Programa de Lealtad:
                    </span>
                    <span className="text-xs font-black text-zinc-100">
                      {LOYALTY_TIERS[selectedClient.NivelLealtad || 'Estandar']?.badge || 'Bronce'} — {selectedClient.NivelLealtad || 'Estándar'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-zinc-400 block font-semibold">Descuento Activo:</span>
                    <span className="text-xs font-black font-mono tabular-nums text-emerald-400">
                      {selectedClient.DescuentoPorcentaje ?? 0}% OFF
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-zinc-800/80">
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ELIMINAR */}
      {isDeleteModalOpen && selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="bg-[#12151c] border border-zinc-800/80 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 text-center space-y-4 animate-modal-in">
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 mx-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-base font-extrabold text-zinc-100">¿Eliminar Cliente?</h3>
            <p className="text-xs text-zinc-400">
              ¿Estás seguro de que deseas eliminar al cliente <strong className="text-zinc-100">{selectedClient.Nombre}</strong>?
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs transition-colors duration-150 btn-press cursor-pointer"
              >
                Sí, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#12151c] border border-emerald-500/30 text-zinc-100 px-4 py-3.5 rounded-xl shadow-2xl flex items-center gap-3 animate-toast-in">
          <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default ClientView;


