const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const root = path.join(__dirname, '..');
const source = path.join(root, 'assets', 'nexlive-app-icon.svg');
const res = path.join(root, 'android', 'app', 'src', 'main', 'res');
const sizes = { 'mdpi':48, 'hdpi':72, 'xhdpi':96, 'xxhdpi':144, 'xxxhdpi':192 };
(async () => {
  for (const [density,size] of Object.entries(sizes)) {
    const dir = path.join(res, 'mipmap-' + density);
    fs.mkdirSync(dir,{recursive:true});
    await sharp(source).resize(size,size).png().toFile(path.join(dir,'ic_launcher.png'));
    await sharp(source).resize(size,size).png().toFile(path.join(dir,'ic_launcher_round.png'));
  }
  // Use the generated raster launcher icons rather than the template adaptive icon.
  const adaptive = path.join(res,'mipmap-anydpi-v26');
  for (const name of ['ic_launcher.xml','ic_launcher_round.xml']) {
    const file = path.join(adaptive,name);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  console.log('NEXLIVE launcher icons generated in all Android densities.');
})().catch(e => { console.error(e); process.exit(1); });
