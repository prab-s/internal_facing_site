// One navigation handoff in browser memory; no persistent storage or saved form data.
let returnState = null;

export function rememberProductChooserState({ product, products, productTypes, seriesRecords }) {
  if (!product?.id) return;
  const selectedProduct = {
    id: Number(product.id),
    model: product.model,
    product_type_key: product.product_type_key,
    series_id: product.series_id ?? null,
    series_name: product.series_name
  };
  returnState = {
    productId: selectedProduct.id,
    productTypeKey: selectedProduct.product_type_key || '',
    seriesId: selectedProduct.series_id == null ? '' : Number(selectedProduct.series_id),
    products: [...products.filter((item) => Number(item.id) !== selectedProduct.id), selectedProduct],
    productTypes: [...productTypes],
    seriesRecords: [...seriesRecords]
  };
}

export function takeProductChooserState(productId) {
  const state = returnState;
  returnState = null;
  return state?.productId === Number(productId) ? state : null;
}
