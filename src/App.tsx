import { useEffect, useMemo, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { CommandPalette } from './components/CommandPalette';
import { CompareModal } from './components/CompareModal';
import { CompareTray } from './components/CompareTray';
import { CourseDrawer } from './components/CourseDrawer';
import { EvolutionView } from './components/EvolutionView';
import { Footer } from './components/Footer';
import { KpiStrip } from './components/KpiStrip';
import { MapStatesView } from './components/MapStatesView';
import { Masthead } from './components/Masthead';
import { RankingView } from './components/RankingView';
import { Toast } from './components/ui/Toast';
import { useAppState } from './hooks/useAppState';
import { activeYearForEdition } from './utils/format';

export function App() {
  const [paletteOpen, setPaletteOpen] = useState(false);

  const {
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
  } = useAppState();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const yr = activeYearForEdition(filters.edition);

  const isFiltered =
    filters.q.trim() !== '' ||
    filters.uf !== 'all' ||
    filters.regiao !== 'all' ||
    filters.cat !== 'all' ||
    filters.conceito !== 'all' ||
    filters.cebasOnly ||
    filters.favOnly ||
    filters.shrinkOnly ||
    filters.minN > 0 ||
    filters.minParticipacao > 0;

  // Slice used for KPI Strip when filters are active in Ranking tab
  const kpiFilteredCourses = useMemo(() => {
    if (!isFiltered) return courses;
    const q = filters.q.trim().toLowerCase();
    return courses.filter((c) => {
      const ed = c.edicoes[yr];
      if (!ed) return false;
      if (q) {
        const hay = `${c.sigla} ${c.siglaOficial || ''} ${c.nomeIes} ${c.municipio} ${c.uf} ${c.coCurso}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.uf !== 'all' && c.uf !== filters.uf) return false;
      if (filters.regiao !== 'all' && c.regiao !== filters.regiao) return false;
      if (filters.cat !== 'all') {
        if (filters.cat === 'all_public') {
          if (!c.categoria.startsWith('Pública')) return false;
        } else if (filters.cat === 'all_private') {
          if (c.categoria.startsWith('Pública')) return false;
        } else if (c.categoria !== filters.cat) {
          return false;
        }
      }
      if (filters.conceito !== 'all') {
        const cm = ed.conceitoMec;
        if (filters.conceito === '4-5') {
          if (cm !== 4 && cm !== 5) return false;
        } else if (filters.conceito === '1-2') {
          if (cm !== 1 && cm !== 2) return false;
        } else if (String(cm) !== filters.conceito) {
          return false;
        }
      }
      if (filters.cebasOnly && !c.cebas) return false;
      if (filters.favOnly && !favorites.has(c.coCurso)) return false;
      if (filters.shrinkOnly && !c.delta25to26.alertaEncolhimento) return false;
      if (filters.minN > 0 && (ed.avaliados ?? 0) < filters.minN) return false;
      if (
        filters.minParticipacao > 0 &&
        (ed.taxaParticipacao ?? -1) < filters.minParticipacao
      ) {
        return false;
      }
      return true;
    });
  }, [courses, filters, yr, favorites, isFiltered]);

  const activeCourse = useMemo(
    () => (activeCourseId ? courses.find((c) => c.coCurso === activeCourseId) || null : null),
    [courses, activeCourseId],
  );

  const selectedCompareCourses = useMemo(
    () =>
      compareIds
        .map((id) => courses.find((c) => c.coCurso === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [courses, compareIds],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Masthead
        edition={filters.edition}
        onEditionChange={(ed) => updateFilter('edition', ed)}
        tab={filters.tab}
        onTabChange={(t) => updateFilter('tab', t)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onShareUrl={copyShareUrl}
        onOpenSearch={() => setPaletteOpen(true)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {loading ? (
          <div className="space-y-6">
            <div className="surface rounded-[20px] h-32 animate-pulse" />
            <div className="surface rounded-[20px] h-96 animate-pulse" />
          </div>
        ) : loadError || !analytics ? (
          <div className="surface rounded-[20px] p-8 text-center space-y-2.5">
            <h1 className="heading-apple text-xl text-primary">
              Erro ao carregar os dados do ENAMED
            </h1>
            <p className="text-sm text-secondary">{loadError || 'Dados indisponíveis.'}</p>
          </div>
        ) : (
          <>
            <KpiStrip
              edition={filters.edition}
              analytics={analytics}
              filteredCourses={kpiFilteredCourses}
              isFiltered={isFiltered}
              onResetFilters={resetFilters}
            />

            {filters.tab === 'ranking' && (
              <RankingView
                courses={courses}
                states={states}
                analytics={analytics}
                filters={filters}
                onUpdateFilter={updateFilter}
                onApplyFilterPatch={applyFilterPatch}
                onResetFilters={resetFilters}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                compareIds={compareIds}
                onToggleCompare={toggleCompare}
                onOpenDrawer={openCourseDrawer}
                onShowToast={showToast}
              />
            )}

            {filters.tab === 'evolucao' && (
              <EvolutionView
                courses={courses}
                analytics={analytics}
                theme={theme}
                onOpenDrawer={openCourseDrawer}
              />
            )}

            {filters.tab === 'analises' && (
              <AnalyticsView
                courses={courses}
                analytics={analytics}
                edition={filters.edition}
                theme={theme}
                onOpenDrawer={openCourseDrawer}
              />
            )}

            {filters.tab === 'mapa' && (
              <MapStatesView
                states={states}
                analytics={analytics}
                edition={filters.edition}
                onSelectUfInRanking={(uf) => {
                  updateFilter('uf', uf);
                  updateFilter('regiao', 'all');
                  updateFilter('tab', 'ranking');
                }}
              />
            )}
          </>
        )}
      </main>

      <Footer analytics={analytics} />

      <CompareTray
        selectedCourses={selectedCompareCourses}
        onRemove={toggleCompare}
        onClear={clearCompare}
        onOpenCompare={openCompareModal}
      />

      {analytics && (
        <CourseDrawer
          course={activeCourse}
          detail={activeCourse ? detailsMap?.[activeCourse.coCurso] : undefined}
          detailsLoading={detailsLoading}
          analytics={analytics}
          edition={filters.edition}
          theme={theme}
          isFavorite={activeCourse ? favorites.has(activeCourse.coCurso) : false}
          isCompared={activeCourse ? compareIds.includes(activeCourse.coCurso) : false}
          onToggleFavorite={toggleFavorite}
          onToggleCompare={toggleCompare}
          onShowToast={showToast}
          onClose={closeCourseDrawer}
        />
      )}

      <CompareModal
        open={compareOpen}
        courses={selectedCompareCourses}
        detailsMap={detailsMap}
        edition={filters.edition}
        theme={theme}
        onClose={() => setCompareOpen(false)}
        onRemoveCourse={toggleCompare}
        onOpenDrawer={openCourseDrawer}
        onShowToast={showToast}
      />

      <CommandPalette
        open={paletteOpen}
        courses={courses}
        favorites={favorites}
        edition={filters.edition}
        onClose={() => setPaletteOpen(false)}
        onSelectCourse={openCourseDrawer}
        onSelectTab={(t) => updateFilter('tab', t)}
      />

      <Toast message={toastMsg} />
    </div>
  );
}

export default App;
