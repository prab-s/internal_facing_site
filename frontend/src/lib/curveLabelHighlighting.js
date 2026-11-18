// Curve labels are separate custom series. Give the matching label emphasis
// so ECharts' blur of the other series does not dim it along with them.
export function attachCurveLabelHighlighting(chart) {
  let activeLabel = null;
  const clear = () => {
    if (activeLabel === null) return;
    chart.dispatchAction({ type: 'downplay', batch: [
      { seriesId: activeLabel.slice(0, -6) }, { seriesId: activeLabel }
    ] });
    activeLabel = null;
  };
  const over = (event) => {
    clear();
    if (event.componentType !== 'series') return;
    // Line-body events carry a seriesIndex but no seriesId (symbol events have both).
    const curveId = event.seriesId ?? chart.getOption().series?.[event.seriesIndex]?.id;
    if (!/^rpm-curve-\d+$/.test(curveId ?? '')) return;
    activeLabel = `${curveId}-label`;
    chart.dispatchAction({ type: 'highlight', batch: [
      { seriesId: curveId }, { seriesId: activeLabel }
    ] });
  };
  chart.on('mouseover', over);
  chart.on('mouseout', clear);
  chart.on('globalout', clear);
  return () => {
    chart.off('mouseover', over);
    chart.off('mouseout', clear);
    chart.off('globalout', clear);
  };
}
