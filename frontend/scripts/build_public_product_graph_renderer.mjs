import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

await mkdir('../customer_facing/app/static/js', { recursive: true });

await build({
  entryPoints: ['src/lib/publicProductGraphRenderer.js'],
  bundle: true,
  format: 'iife',
  globalName: 'PublicProductGraphRenderer',
  outfile: '../customer_facing/app/static/js/product-graph.js',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  sourcemap: false
});

// Both sites must use the same locked ECharts runtime.
await copyFile('node_modules/echarts/dist/echarts.min.js', '../customer_facing/app/static/js/echarts.min.js');
