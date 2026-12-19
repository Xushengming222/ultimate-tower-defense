// npm install && npm run build
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const postcss = require('postcss');
const tailwind = require('tailwindcss');
process.chdir(__dirname);
const read = file => fs.readFileSync(file, 'utf8');
const fa = path.dirname(require.resolve('font-awesome/package.json'));
const font = fs.readFileSync(path.join(fa, 'fonts/fontawesome-webfont.woff2')).toString('base64');
const icons = read(path.join(fa, 'css/font-awesome.min.css')).replace(
  /src:url\([^}]+?;font-weight:/,
  "src:url(data:font/woff2;base64," + font + ") format('woff2');font-weight:"
);
const license = [read('LICENSE'), read(require.resolve('tailwindcss/LICENSE')),
  'Font Awesome 4.7 by Dave Gandy | CSS: MIT | Font: SIL OFL 1.1 | https://fontawesome.com/v4/license/'
].join('\n');

// 直接使用现有主题和设备配置，不再维护第二份颜色和尺寸。
async function compileTheme(device) {
  const style = {};
  const context = {
    document: { documentElement: {dataset: {device}}, createElement: () => style,
      head: { appendChild() {} } },
    tailwind: {}
  };
  context.window = context;
  vm.runInNewContext(read('src/config.js') + '\n' + read('src/theme.js'), context);
  const config = JSON.parse(JSON.stringify(context.tailwind.config));
  config.content = ['./src/*.js', './*.html'];
  const input = '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' + style.textContent;
  const result = await postcss([tailwind(config)]).process(input, {from: undefined});
  return result.css;
}

async function build() {
  fs.mkdirSync('dist', {recursive:true});
  const themes = {};
  for (const name of ['launch', 'phone']) {
    if (process.argv.includes('--desktop') && name.includes('phone')) continue;
    const entry = read(name + '.html');
    const device = entry.match(/data-device="(\w+)"/)[1];
    themes[device] ??= await compileTheme(device);
    const output = entry
      .replace(/  <!-- Tailwind CSS v3 -->[\s\S]*?(?=  <script src="src\/config.js")/,
        () => '<style>/* ' + license + ' */\n' + themes[device] + '\n' + icons + '</style>\n')
      .replace(/<link rel="stylesheet" href="(src\/[\w.-]+)">/g, (_, file) =>
        '<style>\n' + read(file) + '</style>')
      .replace(/<script src="(src\/[\w.-]+)"><\/script>/g, (_, file) => {
        if (file === 'src/theme.js') return '';
        // 原版音频地址是占位符，离线文件保留控件但不请求网络。
        const code = read(file).replace(/<source src="https:\/\/example\.com\/[^>]+>/g, '');
        return '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
      })
      .replace('请检查同目录下是否有完整的 src 文件夹，或使用 dist 中的单文件版。', '请保存到电脑后，使用最新版 Edge 或 Chrome 打开。');
    if (/<script src=|<link rel="stylesheet"|\.\.\/fonts\//.test(output)) throw Error('外部依赖未打包');
    fs.writeFileSync('dist/' + name + '.html', output);
  }
}
build().catch(error => { console.error(error); process.exitCode = 1; });
