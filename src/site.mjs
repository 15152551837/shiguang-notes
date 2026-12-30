// 拾光笔记 · 站点配置
// 改这里就能换博客名、作者介绍和页脚文案。

export const site = {
  title: '拾光笔记',
  author: 'Furina',
  authorInitial: 'F',
  // 正式线上网址（不要带结尾的斜杠）。RSS 与 404 页会使用它。
  url: 'https://15152551837.github.io/shiguang-notes',
  since: 2026,
  description: 'Furina 的个人博客，记录学习笔记、技术实践与生活随想。',
  keywords: ['个人博客', '学习笔记', '技术记录', '生活随记', 'Furina'],

  hero: {
    eyebrow: "Furina's Notebook",
    titleHtml: '把平凡的日子，<br>写成<span class="marker">有光</span>的笔记。',
    lead: '你好，我是 Furina。这里收藏学习中的顿悟、技术里的脚印，还有生活里那些值得停一停的小瞬间。',
  },

  noteCard: {
    label: '今日拾光',
    number: 'No. 001',
    quoteHtml: '“慢一点，<br>也没关系。”',
    textHtml: '把每一个普通的日子，<br>过成有迹可循的光。',
  },

  directions: ['学习笔记', '技术记录', '生活随记'],

  homeQuote: {
    textHtml: '写作，是把一闪而过的日子，<br>变成可以反复翻看的时光。',
    byline: '关于这个博客',
  },

  about: {
    eyebrow: 'ABOUT ME',
    titleHtml: '你好，<br>我是 <span class="marker">Furina</span>。',
    lead: '欢迎来到拾光笔记——我的个人自留地，也是我用文字整理世界的地方。',
    story: [
      '我相信，很多当时觉得微不足道的瞬间，隔一段时间回头看，都会闪着光。所以想在这里，把它们一一拾起来。',
      '「拾光」是拾起微光的意思。没有宏大的叙事，只是想认真地记录：今天学到了什么，踩过哪些坑，又被哪句话轻轻打动。',
    ],
    topics: [
      {
        name: '学习笔记',
        glyph: '✎',
        text: '把概念讲给自己听，让理解留下痕迹。',
      },
      {
        name: '技术记录',
        glyph: '⌘',
        text: '记录实践、工具和解决问题时的思路。',
      },
      {
        name: '生活随记',
        glyph: '☼',
        text: '收藏日常里的小确幸、小情绪和慢下来的时刻。',
      },
    ],
    closing: '愿这里的每一篇文字，都能在未来的某一天，给自己一点回响。',
    littleNoteTitle: '给来访的你',
    littleNote: '谢谢你路过这里。不必急着读完，挑一篇顺眼的，慢慢看就好。',
  },
};
