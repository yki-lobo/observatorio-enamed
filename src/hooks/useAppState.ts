import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnalyticsSummary,
  CourseDetail,
  CourseSummary,
  EditionMode,
  FilterState,
  SortKey,
  StateSummary,
  TabId,
  ThemeMode,
} from '../types/enamed';

const DEFAULT_FILTERS: FilterState = {
  edition: 'compare',
  tab: 'ranking',
  q: '',
  uf: 'all',
  regiao: 'all',
  cat: 'all',
  conceito: 'all',
  cebasOnly: false,
  favOnly: false,
  includeSc: false,
  shrinkOnly: false,
  minN: 0,
  minParticipacao: 0,
  sort: 'pct',
  sortDir: 'desc',
};

function parseFromUrl(): {
  filters: FilterState;
  compareIds: string[];
  activeCourseId: string | null;
} {
  const params = new URLSearchParams(window.location.search);
  const ano = params.get('ano');
  const edition: EditionMode =
    ano === '2025' || ano === '2026' || ano === 'compare' ? ano : 'compare';

  const tabRaw = params.get('tab');
  const tab: TabId =
    tabRaw === 'ranking' ||
    tabRaw === 'evolucao' ||
    tabRaw === 'analises' ||
    tabRaw === 'mapa'
      ? tabRaw
      : 'ranking';

  const sortRaw = params.get('sort');
  const sort: SortKey =
    sortRaw === 'pct' ||
    sortRaw === 'wilson' ||
    sortRaw === 'nota' ||
    sortRaw === 'deltaUp' ||
    sortRaw === 'deltaDown' ||
    sortRaw === 'avaliados' ||
    sortRaw === 'mec' ||
    sortRaw === 'participacao'
      ? sortRaw
      : 'pct';

  const sortDirRaw = params.get('dir');
  const sortDir = sortDirRaw === 'asc' ? 'asc' : 'desc';

  const minNRaw = Number(params.get('minN'));
  const minN = Number.isFinite(minNRaw) && minNRaw >= 0 ? Math.min(200, minNRaw) : 0;

  const minPartRaw = Number(params.get('minPart'));
  const minParticipacao =
    Number.isFinite(minPartRaw) && minPartRaw >= 0 ? Math.min(95, minPartRaw) : 0;

  const cmpRaw = params.get('cmp') || '';
  const compareIds = cmpRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const activeCourseId = params.get('curso') || null;

  return {
    filters: {
      edition,
      tab,
      q: params.get('q') || '',
      uf: params.get('uf') || 'all',
      regiao: params.get('regiao') || 'all',
      cat: params.get('cat') || 'all',
      conceito: params.get('conceito') || 'all',
      cebasOnly: params.get('cebas') === '1',
      favOnly: params.get('fav') === '1',
      includeSc: params.get('sc') === '1',
      shrinkOnly: params.get('shrink') === '1',
      minN,
      minParticipacao,
      sort,
      sortDir,
    },
    compareIds,
    activeCourseId,
  };
}

function serializeToUrl(
  filters: FilterState,
  compareIds: string[],
  activeCourseId: string | null,
): string {
  const params = new URLSearchParams();
  if (filters.edition !== DEFAULT_FILTERS.edition) params.set('ano', filters.edition);
  if (filters.tab !== DEFAULT_FILTERS.tab) params.set('tab', filters.tab);
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.uf !== 'all') params.set('uf', filters.uf);
  if (filters.regiao !== 'all') params.set('regiao', filters.regiao);
  if (filters.cat !== 'all') params.set('cat', filters.cat);
  if (filters.conceito !== 'all') params.set('conceito', filters.conceito);
  if (filters.cebasOnly) params.set('cebas', '1');
  if (filters.favOnly) params.set('fav', '1');
  if (filters.includeSc) params.set('sc', '1');
  if (filters.shrinkOnly) params.set('shrink', '1');
  if (filters.minN > 0) params.set('minN', String(filters.minN));
  if (filters.minParticipacao > 0) params.set('minPart', String(filters.minParticipacao));
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set('sort', filters.sort);
  if (filters.sortDir !== DEFAULT_FILTERS.sortDir) params.set('dir', filters.sortDir);
  if (compareIds.length > 0) params.set('cmp', compareIds.join(','));
  if (activeCourseId) params.set('curso', activeCourseId);

  const qs = params.toString();
  return qs ? `?${qs}` : window.location.pathname;
}

export function useAppState() {
  const initial = useRef(parseFromUrl());
  const [filters, setFiltersState] = useState<FilterState>(initial.current.filters);
  const [compareIds, setCompareIds] = useState<string[]>(initial.current.compareIds);
  const [activeCourseId, setActiveCourseId] = useState<string | null>(
    initial.current.activeCourseId,
  );
  const [compareOpen, setCompareOpen] = useState(false);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('enamed-theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('enamed-favorites');
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  });

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [states, setStates] = useState<StateSummary[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [detailsMap, setDetailsMap] = useState<Record<string, CourseDetail> | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const detailsPromiseRef = useRef<Promise<Record<string, CourseDetail> | null> | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  }, []);

  // Load initial summary datasets in parallel
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/data/courses_summary.json').then((r) => {
        if (!r.ok) throw new Error(`Falha ao carregar cursos (${r.status})`);
        return r.json();
      }),
      fetch('/data/states_summary.json').then((r) => {
        if (!r.ok) throw new Error(`Falha ao carregar UFs (${r.status})`);
        return r.json();
      }),
      fetch('/data/analytics_summary.json').then((r) => {
        if (!r.ok) throw new Error(`Falha ao carregar análises (${r.status})`);
        return r.json();
      }),
    ])
      .then(([cData, sData, aData]) => {
        if (!active) return;
        setCourses(cData.courses || []);
        setStates(sData.states || []);
        setAnalytics(aData);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Erro ao carregar os dados');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Lazy-load detailed microdata distributions (Raio-X / Compare) on demand
  const ensureCourseDetails = useCallback(async () => {
    if (detailsMap) return detailsMap;
    if (detailsPromiseRef.current) return detailsPromiseRef.current;
    setDetailsLoading(true);
    detailsPromiseRef.current = fetch('/data/course_details.json')
      .then((r) => {
        if (!r.ok) throw new Error(`Falha ao carregar detalhes (${r.status})`);
        return r.json();
      })
      .then((data: Record<string, CourseDetail>) => {
        setDetailsMap(data);
        setDetailsLoading(false);
        return data;
      })
      .catch(() => {
        detailsPromiseRef.current = null;
        setDetailsLoading(false);
        showToast('Não foi possível carregar o detalhamento de notas.');
        return null;
      });
    return detailsPromiseRef.current;
  }, [detailsMap, showToast]);

  // Warm up course_details.json asynchronously right after initial render, or when URL had ?curso=
  useEffect(() => {
    if (!loading && !loadError && !detailsMap) {
      const timer = window.setTimeout(() => {
        void ensureCourseDetails();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [loading, loadError, detailsMap, ensureCourseDetails]);

  // If URL had ?curso=..., trigger lazy load immediately
  useEffect(() => {
    if (activeCourseId) {
      void ensureCourseDetails();
    }
  }, [activeCourseId, ensureCourseDetails]);

  // Sync theme to DOM & localStorage
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('enamed-theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  // Sync URL query params
  useEffect(() => {
    const nextUrl = serializeToUrl(filters, compareIds, activeCourseId);
    window.history.replaceState(null, '', nextUrl);
  }, [filters, compareIds, activeCourseId]);

  const updateFilter = useCallback(
    <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
      setFiltersState((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const applyFilterPatch = useCallback((patch: Partial<FilterState>, resetBase = false) => {
    setFiltersState((prev) => ({
      ...(resetBase ? { ...DEFAULT_FILTERS, edition: prev.edition, tab: prev.tab } : prev),
      ...patch,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFiltersState((prev) => ({
      ...DEFAULT_FILTERS,
      edition: prev.edition,
      tab: prev.tab,
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleFavorite = useCallback(
    (coCurso: string) => {
      setFavorites((prev) => {
        const next = new Set(prev);
        if (next.has(coCurso)) {
          next.delete(coCurso);
          showToast('Removido dos favoritos');
        } else {
          next.add(coCurso);
          showToast('Curso salvo nos favoritos');
        }
        try {
          localStorage.setItem('enamed-favorites', JSON.stringify([...next]));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [showToast],
  );

  const toggleCompare = useCallback(
    (coCurso: string) => {
      setCompareIds((prev) => {
        if (prev.includes(coCurso)) {
          return prev.filter((id) => id !== coCurso);
        }
        if (prev.length >= 4) {
          showToast('Limite de 4 cursos na comparação lado a lado');
          return prev;
        }
        return [...prev, coCurso];
      });
    },
    [showToast],
  );

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    setCompareOpen(false);
  }, []);

  const openCourseDrawer = useCallback(
    (coCurso: string) => {
      setActiveCourseId(coCurso);
      void ensureCourseDetails();
    },
    [ensureCourseDetails],
  );

  const closeCourseDrawer = useCallback(() => {
    setActiveCourseId(null);
  }, []);

  const openCompareModal = useCallback(() => {
    void ensureCourseDetails();
    setCompareOpen(true);
  }, [ensureCourseDetails]);

  const copyShareUrl = useCallback(() => {
    const url = window.location.href;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => showToast('Link do recorte copiado para a área de transferência'))
        .catch(() => showToast('Copie o endereço na barra do navegador'));
    } else {
      showToast('Copie o endereço na barra do navegador');
    }
  }, [showToast]);

  return {
    filters,
    updateFilter,
    applyFilterPatch,
    resetFilters,
    compareIds,
    toggleCompare,
    clearCompare,
    compareOpen,
    setCompareOpen,
    openCompareModal,
    activeCourseId,
    openCourseDrawer,
    closeCourseDrawer,
    theme,
    toggleTheme,
    favorites,
    toggleFavorite,
    courses,
    states,
    analytics,
    loading,
    loadError,
    detailsMap,
    detailsLoading,
    toastMsg,
    showToast,
    copyShareUrl,
  };
}
