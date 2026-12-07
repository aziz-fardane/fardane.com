const process = require('node:process')
const Encore = require('@symfony/webpack-encore')

if (!Encore.isRuntimeEnvironmentConfigured()) {
    Encore.configureRuntimeEnvironment(process.env.NODE_ENV || 'dev')
}

Encore
    .setOutputPath('dist/')
    .setPublicPath('/dist')

    // Clean up the output directory before building
    .cleanupOutputBeforeBuild()
    .disableSingleRuntimeChunk()

    .enableSourceMaps(!Encore.isProduction())
    .enableVersioning(Encore.isProduction())

    // Enable notifications on build completion/errors
    .enableBuildNotifications()

    // enables the Symfony UX Stimulus bridge (used in assets/js/stimulus.js)
    .enableStimulusBridge('./_assets/controllers.json')

    // Enable scss and postcss support for styling
    .enablePostCssLoader()

    .configureManifestPlugin((options) => {
        options.fileName = '../_data/manifest.json'
    })

    .configureWatchOptions(options => {
        options.ignored = [
            '**/_site/dist/**',  // Make sure it’s not watching dist
            '**/node_modules/**',
        ];
    })
    .addEntry('main', './_assets/main.js')

    .copyFiles({
        from: './_assets/images',
        to: Encore.isProduction() ? 'images/[path][name].[contenthash:8].[ext]' : 'images/[path][name].[ext]',
    })

    // Also copy images without hash so hardcoded paths in content (e.g. <img src="/dist/images/...">)
    // continue to work even when versioning is enabled.
    .copyFiles({
        from: './_assets/images',
        to: 'images/[path][name].[ext]',
    })

    .copyFiles({
        from: './_assets/pdf',
        to: Encore.isProduction() ? 'pdf/[path][name].[contenthash:8].[ext]' : 'pdf/[path][name].[ext]',
    })

    // Keep unhashed PDFs too, so old/indexed URLs (e.g. /dist/pdf/report.pdf)
    // and direct links from external sites keep resolving.
    .copyFiles({
        from: './_assets/pdf',
        to: 'pdf/[path][name].[ext]',
    })

module.exports = Encore.getWebpackConfig()
