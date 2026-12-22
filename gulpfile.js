const { src, dest, watch, parallel, series } = require("gulp");
const gulp = require("gulp");
const babel = require('gulp-babel');
const sass = require('gulp-sass')(require('sass'));
const concat = require('gulp-concat');
const minify = require('gulp-minify');
const autoprefixer = require('gulp-autoprefixer');
const cache = require('gulp-cache');
const jsinclude = require('gulp-include');
const fileinclude = require('gulp-file-include');
const removeHtmlComments = require('gulp-remove-html-comments');
const imagemin = require('gulp-imagemin');
const webp = require('gulp-webp');
const uglify = require('gulp-uglify');
const rename = require("gulp-rename");
const ghPages = require('gulp-gh-pages');
const merge = require('merge-stream');
const childProcess = require('child_process');
const browserSync = require('browser-sync').create();

const CONFIGS = [
  require('./gulp.config.web')
];

const paths = {
  html: {
    src: 'src/html/**/*.html',
    dest: 'dist/'
  },
  partial_html: {
    src: 'src/partial/**/*.html',
    dest: 'dist/'
  },
  css: {
    src: 'src/scss/**/*.scss',
    // dest: 'dist/web/assets/css'
  },
  js: {
    src: 'src/javascripts/**/*.js',
    // dest: 'dist/web/assets/js'
  },
  media: {
    src: 'src/images/**/*.{jpg,png,svg,json}',
    // dest: 'dist/web/assets/img'
  },
  assets: {
    src: 'src/assets/**/*.{jpg,png,svg}',
    dest: 'dist/assets'
  },
  // 網站圖示（favicon 等）需放在網站根目錄
  root: {
    src: 'src/root/**/*',
    dest: 'dist/'
  },
  data: {
    src: 'src/data/**/*.json'
  }
};


function clean(cb) {
  cb();
}

function productData(cb) {
  childProcess.execFileSync(process.execPath, ['scripts/generate-product-list-data.js'], {
    cwd: __dirname,
    stdio: 'inherit'
  });
  cb();
}

function html(cb) {
  return gulp
        .src(paths.html.src)
        .pipe(fileinclude({
            prefix: '@@',
            basepath: '@file',
            indent: true//保留退位
        }))
        .pipe(removeHtmlComments())
        .pipe(dest(paths.html.dest))
}

function css(cb) {
  const tasks = CONFIGS.map(config => {
      return gulp.src(config.css.sourcePaths)
          // .pipe(sass().on('error', sass.logError))
          .pipe(sass({outputStyle: 'compressed'}).on('error', sass.logError))
          .pipe(autoprefixer())
          .pipe(gulp.dest(config.css.exportPath))
  });
  return merge(tasks);
}

// function cssMin(cb) {
//   const tasks = CONFIGS.map(config => {
//       return gulp.src(config.cssMin.sourcePaths)
//           .pipe(sass({outputStyle: 'compressed'}).on('error', sass.logError))
//           .pipe(autoprefixer())
//           .pipe(gulp.dest(config.cssMin.exportPath))
//   });
//   return merge(tasks);
// }

function js(cb) {
  const tasks = CONFIGS.map(config => {
    return gulp.src(config.js.sourcePaths)
        
        .pipe(jsinclude({extendsion:'js', hardFail: false})).on('error', console.log)
        .pipe(uglify({output:{comments:"some"}})) //https://github.com/terinjokes/gulp-uglify/releases/tag/v3.0.0
        // .pipe(rename({ suffix: ".min" }))
        .pipe(gulp.dest(config.js.exportPath))
  });
  return merge(tasks);
}

function media(cb) {
  const tasks = CONFIGS.map(config => {
      return gulp.src(config.media.sourcePaths)
          .pipe(imagemin([
            imagemin.gifsicle({interlaced: true}),
            imagemin.mozjpeg({quality: 75, progressive: true}),
            imagemin.optipng({optimizationLevel: 5}),
            imagemin.svgo({
              plugins: [
                {removeViewBox: true},
                {cleanupIDs: false}
              ]
            })
          ]))
          .pipe(gulp.dest(config.media.exportPath))
  });
  return merge(tasks);
}

function root(cb) {
  return src(paths.root.src)
    .pipe(dest(paths.root.dest));
}

function assets(cb) {
  return src(paths.assets.src) // src() can also be placed in the middle of a pipeline to add files to the stream based on the given globs.
    .pipe(dest(paths.assets.dest)); // dest() is given an output directory string
}

// 圖片一般格式壓縮
// function compressImage() {
//   return src(['dist/img/**/*.{jpg,png,svg}'])
//       .pipe(imagemin())
//       .pipe(dest('dist/img-opt/'));
// }

// function generateWebp() {
//   return src(['dist/img/**/*.{jpg,png,svg}'])
//     .pipe(webp())
//     .pipe(dest('dist/img-opt/'));
// }

function watchFiles() {  
  browserSync.init({
    server: {
      baseDir: "./dist",
      index: "/index.html"
    }
  }); 
  watch(paths.html.src, html).on('change', browserSync.reload);
  watch(paths.partial_html.src, html).on('change', browserSync.reload);
  watch(paths.data.src, series(productData, html)).on('change', browserSync.reload);
  watch(paths.css.src, css).on('change', browserSync.reload);
  watch(paths.js.src, js).on('change', browserSync.reload);
  watch(paths.media.src, media).on('change', browserSync.reload);
  watch(paths.assets.src, assets).on('change', browserSync.reload);
  watch(paths.root.src, root).on('change', browserSync.reload);
}


/*
 * Specify if tasks run in series or parallel using `gulp.series` and `gulp.parallel`
 */
const default_build = series(clean, productData, parallel(html, css, js, media, assets, root), watchFiles);
const build = series(clean, productData, parallel(html, css, js, media, assets, root));
// parallel(html, css, scripts, images), watchFiles

/*
 * You can use CommonJS `exports` module notation to declare tasks
 */
exports.css = css;
exports.js = js;
exports.media = media;
exports.root = root;
exports.productData = productData;
exports.watch = watchFiles;
exports.output = series(parallel(media,css,js));
exports.build = build;
/*
 * Define default task that can be called by just running `gulp` from cli
 */
exports.default = default_build;

// gulp v3
// gulp.task('deploy', function() {
//   return gulp.src('./dist/**/*')
//     .pipe(ghPages({
//       message: 'Update ' + new Date().toLocaleString('zh-TW', {timeZone: 'Asia/Taipei'})
//     }));
// });

function deploy() {
  return src('./dist/**/*')
    .pipe(ghPages({
      message: 'Update ' + new Date().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })
    }));
}

exports.deploy = deploy;
