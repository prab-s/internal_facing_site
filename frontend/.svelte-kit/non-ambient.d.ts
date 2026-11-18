
// this file is generated — do not edit it


declare module "svelte/elements" {
	export interface HTMLAttributes<T> {
		'data-sveltekit-keepfocus'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-noscroll'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-preload-code'?:
			| true
			| ''
			| 'eager'
			| 'viewport'
			| 'hover'
			| 'tap'
			| 'off'
			| undefined
			| null;
		'data-sveltekit-preload-data'?: true | '' | 'hover' | 'tap' | 'off' | undefined | null;
		'data-sveltekit-reload'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-replacestate'?: true | '' | 'off' | undefined | null;
	}
}

export {};


declare module "$app/types" {
	type MatcherParam<M> = M extends (param : string) => param is (infer U extends string) ? U : string;

	export interface AppTypes {
		RouteId(): "/" | "/bulk-actions" | "/bulk-import" | "/catalogue" | "/cms-experimental" | "/cms" | "/editor" | "/editor/create" | "/editor/edit" | "/editor/edit/[product]" | "/editor/product-types" | "/editor/product-types/create" | "/editor/product-types/edit" | "/editor/product-types/edit/[product_type]" | "/editor/product" | "/editor/product/create" | "/editor/product/edit" | "/editor/quote-requests" | "/editor/series" | "/editor/series/create" | "/editor/series/edit" | "/editor/series/edit/[series]" | "/enquiries" | "/entry" | "/map" | "/products" | "/products/type" | "/products/type/[product_type]" | "/products/[product]" | "/quotes" | "/series" | "/series/[series]" | "/setup" | "/template-builder-v2" | "/template-builder" | "/viewer" | "/viewer/[tab]" | "/viewer/[tab]/[[record]]";
		RouteParams(): {
			"/editor/edit/[product]": { product: string };
			"/editor/product-types/edit/[product_type]": { product_type: string };
			"/editor/series/edit/[series]": { series: string };
			"/products/type/[product_type]": { product_type: string };
			"/products/[product]": { product: string };
			"/series/[series]": { series: string };
			"/viewer/[tab]": { tab: string };
			"/viewer/[tab]/[[record]]": { tab: string; record?: string | undefined }
		};
		LayoutParams(): {
			"/": { product?: string | undefined; product_type?: string | undefined; series?: string | undefined; tab?: string | undefined; record?: string | undefined };
			"/bulk-actions": Record<string, never>;
			"/bulk-import": Record<string, never>;
			"/catalogue": Record<string, never>;
			"/cms-experimental": Record<string, never>;
			"/cms": Record<string, never>;
			"/editor": { product?: string | undefined; product_type?: string | undefined; series?: string | undefined };
			"/editor/create": Record<string, never>;
			"/editor/edit": { product?: string | undefined };
			"/editor/edit/[product]": { product: string };
			"/editor/product-types": { product_type?: string | undefined };
			"/editor/product-types/create": Record<string, never>;
			"/editor/product-types/edit": { product_type?: string | undefined };
			"/editor/product-types/edit/[product_type]": { product_type: string };
			"/editor/product": Record<string, never>;
			"/editor/product/create": Record<string, never>;
			"/editor/product/edit": Record<string, never>;
			"/editor/quote-requests": Record<string, never>;
			"/editor/series": { series?: string | undefined };
			"/editor/series/create": Record<string, never>;
			"/editor/series/edit": { series?: string | undefined };
			"/editor/series/edit/[series]": { series: string };
			"/enquiries": Record<string, never>;
			"/entry": Record<string, never>;
			"/map": Record<string, never>;
			"/products": { product_type?: string | undefined; product?: string | undefined };
			"/products/type": { product_type?: string | undefined };
			"/products/type/[product_type]": { product_type: string };
			"/products/[product]": { product: string };
			"/quotes": Record<string, never>;
			"/series": { series?: string | undefined };
			"/series/[series]": { series: string };
			"/setup": Record<string, never>;
			"/template-builder-v2": Record<string, never>;
			"/template-builder": Record<string, never>;
			"/viewer": { tab?: string | undefined; record?: string | undefined };
			"/viewer/[tab]": { tab: string; record?: string | undefined };
			"/viewer/[tab]/[[record]]": { tab: string; record?: string | undefined }
		};
		Pathname(): "/" | "/bulk-actions" | "/bulk-import" | "/catalogue" | "/cms-experimental" | "/cms" | "/editor" | "/editor/create" | "/editor/edit" | `/editor/edit/${string}` & {} | "/editor/product-types" | "/editor/product-types/create" | "/editor/product-types/edit" | `/editor/product-types/edit/${string}` & {} | "/editor/quote-requests" | "/editor/series" | "/editor/series/create" | "/editor/series/edit" | `/editor/series/edit/${string}` & {} | "/enquiries" | "/entry" | "/map" | "/products" | `/products/type/${string}` & {} | `/products/${string}` & {} | "/quotes" | `/series/${string}` & {} | "/setup" | "/template-builder-v2" | "/template-builder" | "/viewer" | `/viewer/${string}${string}` & {};
		ResolvedPathname(): `${"" | `/${string}`}${ReturnType<AppTypes['Pathname']>}`;
		Asset(): "/favicon.ico" | "/favicon.png" | string & {};
	}
}