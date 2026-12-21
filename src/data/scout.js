// 每个字符是一个像素。各部件朝右绘制，以便独立调整发梢、背包和枪托。
export const palette = {
  k: '#272339', d: '#515174', m: '#938fac', s: '#c9c6d9', w: '#f5f1f5', h: '#ffffff',
  f: '#ffe3d3', t: '#f3b3a6', r: '#bb547c', p: '#f78cac', l: '#ffb7ce', a: '#ffe3eb',
  b: '#4567b6', c: '#87b8ff', i: '#b4e4ff', g: '#ffc45e', y: '#fff7bc'
};

export const parts = {
  head: [
    '....kk.....kk....',
    '...klpk...kalk...',
    '...kapkkkkklpk...',
    '...klpllllpprk...',
    '..kpllalllllppk..',
    '.kpllllllppppprk.',
    '.krppplaaaaallllk',
    '.krrrlppppppppprk',
    '.kswwswwmrrrrrrk.',
    'kswhswsmfwsswsdk.',
    'kwbwbwmfffmsswsk.',
    'ksbbcmfkkfffkkmk.',
    '.ksbbffhbfffhbk..',
    '.kswmffbcfffbck..',
    '.kmswfttffffttk..',
    'kswsdmfffftffk...',
    '.kmd..kktttkk....'
  ],
  hair: [
    '...kswwsk',
    '..kswwwsk',
    '.kswwssmk',
    'kswwssmk.',
    'ksswsmck.',
    '.kssmcck.',
    '.kmcccbk.',
    'kcccbkk..',
    '.kkbk....'
  ],
  pack: [
    '.kpkkpk.',
    'klllllpk',
    'klaaaprk',
    'klpppprk',
    'krpppprk',
    'kpllprrk',
    'kprrprk.',
    '.kkkkk..'
  ],
  jacket: [
    '..kfftk..',
    '.kpkwkpk.',
    'klpkdkplk',
    'kppkwkplk',
    'krpkwkprk',
    '.kwwwwwk.',
    '.kddkddk.',
    '.kkkkkkk.'
  ],
  shoe: ['kffk.', 'kwwk.', 'kdddk', '.kkkk'],
  rifle: [
    '......kkk..........',
    '.....kdick.........',
    'kkkkkkkkkkkkkk.....',
    'kccbbddddddddkkkkkk',
    'kbkkkbbccbcbbkddddk',
    'kk..kfkkbbkfkkkkkkk',
    '....kk..kdk........',
    '.......kdk.........',
    '.......kk..........'
  ],
  flare: ['..i....','k.ih.i.','ihhhhhi','..ih...','..i....'],
  bunny: ['.k..k.', 'klkklk', 'kllllk', 'kakkak', '.kppk.', '..kk..']
};
