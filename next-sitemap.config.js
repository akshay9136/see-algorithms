/** @type {import('next-sitemap').IConfig} */

module.exports = {
    siteUrl: 'https://see-algorithms.com',
    exclude: [
        '/auth/*',
        '/buy-credits',
        '/refund-policy',
        '/sorting/embed/*',
        '/searching/embed/*',
        '/graph/embed/*',
        '/data-structures/embed/*',
    ],
}
