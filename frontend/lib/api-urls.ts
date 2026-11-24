const apiOrigin = process.env.NEXT_PUBLIC_API_ORIGIN ?? "http://127.0.0.1:4000";

const productsUrl = `${apiOrigin}/api/v1/products`;

export {
    productsUrl
}