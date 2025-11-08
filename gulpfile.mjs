import gulp from 'gulp';
import dartSass from 'sass';
import gulpSass from 'gulp-sass';
import uglify from 'gulp-uglify';
import rename from 'gulp-rename';
import filter from 'gulp-filter';
import path from 'path';
import del from 'del';
import through2 from 'through2';
import sharp from 'sharp';
import fs from 'fs';
import { join } from 'path';

const sass = gulpSass(dartSass);

// ----------------------
// PATHS
// ----------------------
const cssSourceGlob = './assets/sass/**/*.scss';
const cssOutputDir = './assets/css';
const generatedCssFiles = [
    `${cssOutputDir}/custom.min.css`,
    `${cssOutputDir}/main.min.css`,
    `${cssOutputDir}/noscript.min.css`
];

const imagesSrc = 'images/*.*';          // original source images
const imagesFullDir = 'images/fulls';    // full-size output
const imagesThumbsDir = 'images/thumbs'; // thumbnails output

// ----------------------
// IMAGE TASKS (SAFE)
// ----------------------

// Clean only generated folders (fulls and thumbs)
gulp.task('clean-images', function () {
    return del([`${imagesFullDir}/*`, `${imagesThumbsDir}/*`]);
});

// Resize images using sharp
gulp.task('resize-images', function () {
    return gulp.src(imagesSrc)
        .pipe(through2.obj(async (file, _, cb) => {
            if (file.isBuffer()) {
                const filename = path.basename(file.path);

                // Ensure output directories exist
                [imagesFullDir, imagesThumbsDir].forEach(dir => {
                    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
                });

                try {
                    // Full size: 1024px width
                    const fullBuffer = await sharp(file.contents)
                        .resize({ width: 1024 })
                        .withMetadata()
                        .toBuffer();
                    fs.writeFileSync(join(imagesFullDir, filename), fullBuffer);

                    // Thumbnail: 512px width
                    const thumbBuffer = await sharp(file.contents)
                        .resize({ width: 512 })
                        .withMetadata()
                        .toBuffer();
                    fs.writeFileSync(join(imagesThumbsDir, filename), thumbBuffer);

                    cb(null, file);
                } catch (err) {
                    cb(err);
                }
            } else {
                cb(null, file);
            }
        }));
});

// Combined image task
gulp.task('images', gulp.series('clean-images', 'resize-images'));

// ----------------------
// SCSS/CSS TASKS
// ----------------------

// Clear previously generated css
gulp.task('clean-css', function () {
    return del(generatedCssFiles);
});

// Compile SCSS to compressed CSS
gulp.task('sass', gulp.series('clean-css', function compileSass() {
    return gulp.src(cssSourceGlob)
        .pipe(sass({ outputStyle: 'compressed' }).on('error', sass.logError))
        .pipe(rename(path => {
            path.basename += '.min';
        }))
        .pipe(gulp.dest(cssOutputDir));
}));

// Watch SCSS
gulp.task('sass:watch', function () {
    gulp.watch(cssSourceGlob, gulp.series('sass'));
});

// ----------------------
// JS TASKS
// ----------------------

// Minify JS
gulp.task('minify-js', function () {
    return gulp.src('./assets/js/**/*.js')
        .pipe(filter(file => !path.basename(file.path, '.js').endsWith('.min')))
        .pipe(uglify())
        .pipe(rename(path => {
            path.basename += '.min';
            path.extname = '.js';
        }))
        .pipe(gulp.dest('./assets/js'));
});

// ----------------------
// BUILD & DEFAULT TASKS
// ----------------------

gulp.task('build', gulp.series('sass', 'minify-js'));
gulp.task('resize', gulp.series('images'));
gulp.task('default', gulp.series('build', 'resize'));
