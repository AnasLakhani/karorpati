// quiz.js: the questions. Three levels: 0 picture questions (about 4 to 6 years), 1 for 7 to 9, 2 for 10 and up.
// draw() returns { id, t: question, a: answers, k: index of the right one, pics: answers are pictures, show/row: pictures beside the question }
const Quiz = (() => {
  const any = (a, r) => a[Math.floor(r() * a.length)],
    int = (a, b, r) => a + Math.floor(r() * (b - a + 1));
  const mix = (a, r) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // spoken and printed names of the pictures
  const NAMES = {
    icecream: 'ice cream',
    melon: 'watermelon',
    house: 'house',
    'b.red': 'red',
    'b.blue': 'blue',
    'b.yellow': 'yellow',
    'b.green': 'green',
    's.circle': 'circle',
    's.square': 'square',
    's.triangle': 'triangle',
    's.star': 'star',
    's.heart': 'heart'
  };
  const name = id => NAMES[id] || id,
    many = (id, n) => (n === 1 ? name(id) : id === 'fish' ? 'fish' : id === 'mango' ? 'mangoes' : name(id) + 's');

  const PICS = [
    // question, pictures that are right, pictures that are wrong
    ['Which one is an animal?', 'cat rabbit duck fish elephant', 'ball car cake house clock book'],
    ['Which one is a fruit?', 'mango apple banana melon', 'car ball book fish crayon cat'],
    ['Which one can you eat?', 'cake burger icecream apple banana carrot', 'car ball book umbrella clock crayon'],
    ['Which animal can fly?', 'parrot', 'tiger rabbit elephant panda cat'],
    ['Which animal has a long trunk?', 'elephant', 'cat rabbit panda duck tiger'],
    ['Which animal has long ears?', 'rabbit', 'fish duck parrot whale'],
    ['Which animal says meow?', 'cat', 'elephant duck rabbit fish'],
    ['Which animal says quack?', 'duck', 'cat tiger rabbit elephant'],
    ['Which animal can roar?', 'tiger', 'rabbit duck fish parrot'],
    ['Which animal eats bamboo?', 'panda', 'cat fish duck tiger'],
    ['Which one lives in the sea?', 'whale', 'cat rabbit tiger panda elephant'],
    ['Which one drives on the road?', 'car', 'boat rocket balloon'],
    ['Which one sails on the water?', 'boat', 'car rocket clock'],
    ['Which one flies to the moon?', 'rocket', 'boat car duck'],
    ['It is raining! What do you need?', 'umbrella', 'crayon ball clock icecream'],
    ['Which one is very cold?', 'icecream', 'sun burger book ball'],
    ['Which one is very, very hot?', 'sun', 'icecream fish apple ball'],
    ['Where does a king live?', 'castle', 'tent boat car'],
    ['Which one tells the time?', 'clock', 'book ball crayon apple'],
    ['Which one can you read?', 'book', 'ball apple car umbrella'],
    ['Which one can you draw with?', 'crayon', 'cake ball apple clock'],
    ['Which one is yellow?', 'banana', 'apple tree car carrot'],
    ['Which one is red?', 'apple', 'banana tree duck fish'],
    ['Which one is green?', 'tree', 'apple banana duck car'],
    ['Which animal is the biggest?', 'whale', 'cat rabbit duck parrot'],
    ['Which animal is the smallest?', 'bee', 'elephant cat tiger panda'],
    ['What do we eat at a birthday party?', 'cake', 'book clock crayon umbrella'],
    ['Which one can you kick?', 'ball', 'cake clock icecream tree'],
    ['Which one has wheels?', 'car', 'boat fish tree house'],
    ['Which one grows on a tree?', 'mango apple', 'fish car book clock'],
    ['Which one is a vegetable?', 'carrot', 'cake icecream ball clock'],
    ['Which one do we see at night?', 'moon', 'sun crayon cake'],
    ['Which one makes honey?', 'bee', 'cat fish duck elephant'],
    ['Which one do you give to a friend on a birthday?', 'gift', 'tree cloud clock'],
    ['Which one is up in the sky?', 'cloud', 'fish car carrot book'],
    ['Which one smells nice in the garden?', 'flower', 'car clock ball book']
  ].map(([t, y, n]) => ({ t, y: y.split(' '), n: n.split(' ') }));

  const list = s =>
    s
      .trim()
      .split('\n')
      .map(l => {
        const [t, ...a] = l.trim().split('|');
        return { t, a };
      }); // the first answer is the right one
  const MID = list(`
How many days are in a week?|7|5|6|10
How many months are in a year?|12|10|11|7
How many legs does a spider have?|8|6|4|10
How many legs does an ant have?|6|8|4|2
What do bees make?|Honey|Milk|Bread|Cheese
What is a baby cat called?|A kitten|A puppy|A calf|A chick
What is a baby dog called?|A puppy|A kitten|A calf|A lamb
What is a baby cow called?|A calf|A kitten|A lamb|A piglet
What is a baby sheep called?|A lamb|A calf|A puppy|A duckling
Which planet do we live on?|Earth|Mars|Jupiter|Venus
What is ice made of?|Water|Sugar|Glass|Salt
Which animal is the tallest?|Giraffe|Elephant|Horse|Camel
Which bird cannot fly?|Penguin|Parrot|Eagle|Sparrow
What does a caterpillar turn into?|A butterfly|A spider|A bird|A worm
How many minutes are in one hour?|60|100|30|24
How many hours are in one day?|24|12|60|20
Which shape has three sides?|Triangle|Square|Circle|Rectangle
How many sides does a square have?|4|3|5|6
What do we smell with?|Nose|Ears|Eyes|Hands
Which season is the coldest?|Winter|Summer|Spring|Autumn
What is the opposite of heavy?|Light|Big|Hard|Slow
What is the opposite of early?|Late|Fast|Soon|Old
What is the opposite of empty?|Full|Small|Open|Clean
Where do fish live?|In water|In a nest|In a tree|In a cave
What do blue and yellow paint make?|Green|Purple|Orange|Brown
What do red and yellow paint make?|Orange|Green|Purple|Blue
What do red and white paint make?|Pink|Orange|Brown|Gray
Which one is a vegetable?|Carrot|Banana|Mango|Grape
What do plants need to grow?|Water and light|Milk and bread|Toys|Shoes
Who helps you when you are ill?|A doctor|A pilot|A farmer|A singer
Who puts out fires?|A firefighter|A baker|A driver|A painter
Which animal runs the fastest?|Cheetah|Cow|Elephant|Turtle
Which letter comes first in the alphabet?|B|D|M|T
How many letters are in the English alphabet?|26|24|20|30
What do cows give us to drink?|Milk|Juice|Tea|Honey
Which animal is the smallest?|Ant|Dog|Cat|Duck
How many wheels does a bicycle have?|2|3|4|1
What should you do before you eat?|Wash your hands|Go to sleep|Put on a hat|Run outside
What should you do before you cross a road?|Look both ways|Close your eyes|Run fast|Sing a song
Which one is the hottest?|The Sun|A cup of tea|A candle|The beach
Which animal carries its home on its back?|Snail|Dog|Bird|Frog
What does saving money mean?|Keeping it for later|Losing it|Spending it all|Giving it back
How many cents are in one dollar?|100|10|50|1,000
How many tens make one hundred?|10|5|100|20
Which one costs the most?|A house|A bicycle|A sandwich|A pencil
What gives us light during the day?|The Sun|The Moon|A candle|A star at night
Which animal gives us wool?|Sheep|Duck|Fish|Snake
What do you call a person who flies a plane?|A pilot|A sailor|A driver|A chef
Which one is a musical instrument?|Drum|Spoon|Ladder|Pillow`);
  const HARD = list(`
How many zeros are in one million?|6|5|7|9
How many thousands make one million?|1,000|100|10,000|10
What is half of one million?|500,000|50,000|250,000|5,000,000
What is 10 × 100,000?|1,000,000|100,000|10,000,000|110,000
Which planet is the largest?|Jupiter|Saturn|Earth|Neptune
Which planet is closest to the Sun?|Mercury|Venus|Earth|Mars
Which planet is called the Red Planet?|Mars|Venus|Saturn|Mercury
Which ocean is the largest?|Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean
Which mountain is the highest above sea level?|Mount Everest|K2|Kilimanjaro|Mont Blanc
What is the capital of Japan?|Tokyo|Kyoto|Osaka|Seoul
What is the capital of France?|Paris|Lyon|London|Rome
What is the capital of Egypt?|Cairo|Alexandria|Luxor|Tunis
What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth
Which gas do plants take in to make their food?|Carbon dioxide|Oxygen|Helium|Neon
Which gas in the air does our body need?|Oxygen|Helium|Neon|Carbon dioxide
Which part of the body pumps blood?|Heart|Lungs|Stomach|Brain
How many sides does a hexagon have?|6|5|8|7
How many degrees are in a right angle?|90|45|180|60
At what temperature does water boil at sea level?|100 °C|50 °C|0 °C|200 °C
Which metal is liquid at room temperature?|Mercury|Iron|Gold|Silver
What is the largest animal on Earth?|Blue whale|Elephant|Giraffe|Great white shark
Who painted the Mona Lisa?|Leonardo da Vinci|Pablo Picasso|Vincent van Gogh|Claude Monet
Who wrote Romeo and Juliet?|William Shakespeare|Charles Dickens|Roald Dahl|Jane Austen
Which of these is a mammal?|Dolphin|Shark|Penguin|Frog
What do we call an animal that eats only plants?|A herbivore|A carnivore|An omnivore|A predator
What is a budget?|A plan for spending money|A kind of bank|A gold coin|A shopping bag
What does a bank pay you for keeping savings there?|Interest|Rent|A fine|A toll
What is profit?|Money left after costs|Money you borrow|The price tag|A kind of coin
Which instrument usually has 88 keys?|Piano|Guitar|Violin|Drum
How many seconds are in one hour?|3,600|360|60|6,000
How many minutes are in two and a half hours?|150|120|90|250
Which force pulls things down to the ground?|Gravity|Magnetism|Electricity|Sound
What is hot, melted rock from a volcano called?|Lava|Sand|Coal|Marble
Which is the longest?|1 kilometer|100 meters|10 meters|500 centimeters
What is the smallest prime number?|2|1|3|0
On which continent is the Sahara Desert?|Africa|Asia|Australia|Europe
What do the roots of a plant do?|Take in water|Make seeds|Catch insects|Make flowers
How many players from one football team are on the field?|11|9|10|12
How many balls are in one over of cricket?|6|5|4|8
Which sea animal has eight arms?|Octopus|Crab|Dolphin|Seal
How many years are in a century?|100|10|50|1,000
What is the frozen land around the South Pole called?|Antarctica|Greenland|Iceland|Siberia
Which part of a plant makes most of its food?|Leaves|Roots|Petals|Thorns
What do you call the money you pay back later?|A loan|A gift|A prize|A discount
A shop sells a $20 toy at half price. What does it cost?|$10|$5|$15|$2`);

  const near = (n, r, min = 0, spread = 3) => {
    const o = new Set([n]);
    let g = 0;
    while (o.size < 4 && g++ < 200) {
      const v = n + int(-spread, spread, r);
      if (v >= min) o.add(v);
      if (g % 20 === 0) spread++;
    }
    return [...o];
  };
  const cash = n => '$' + n.toLocaleString('en-US'),
    txt = n => n.toLocaleString('en-US');
  const COUNT = ['duck', 'apple', 'fish', 'mango', 'balloon', 'flower', 'car', 'star', 'carrot', 'bee'];
  const GEN = [
    [
      // pictures and small numbers
      r => {
        const n = int(2, 6, r),
          p = any(COUNT, r);
        return { t: `How many ${many(p, 2)} can you see?`, show: [p, n], a: near(n, r, 1, 2).slice(0, 3).map(String) };
      },
      r => {
        const n = int(1, 4, r),
          m = int(1, 2, r),
          p = any(COUNT, r);
        return {
          t: `${n} ${many(p, n)} and ${m} more. How many now?`,
          show: [p, n, m],
          a: near(n + m, r, 1, 2)
            .slice(0, 3)
            .map(String)
        };
      },
      r => {
        const n = int(1, 9, r);
        return {
          t: `Which number comes after ${n}?`,
          a: [
            n + 1,
            ...near(n + 1, r, 1, 3)
              .slice(1)
              .filter(v => v !== n)
          ]
            .slice(0, 3)
            .map(String)
        };
      },
      r => {
        const a = mix([1, 2, 3, 4, 5, 6, 7, 8, 9], r).slice(0, 3);
        return { t: 'Which number is the biggest?', a: a.sort((x, y) => y - x).map(String) };
      },
      r => {
        const s = mix(['circle', 'square', 'triangle', 'star', 'heart'], r).slice(0, 3);
        return { t: `Which one is a ${s[0]}?`, pics: 1, a: s.map(v => 's.' + v) };
      },
      r => {
        const c = mix(['red', 'blue', 'yellow', 'green'], r).slice(0, 3);
        return { t: `Which ball is ${c[0]}?`, pics: 1, a: c.map(v => 'b.' + v) };
      },
      r => {
        const [a, b, c] = mix(['red', 'blue', 'yellow', 'green'], r).map(v => 'b.' + v),
          row = any(
            [
              [a, b, a, b, a],
              [a, a, b, a, a],
              [a, b, b, a, b]
            ],
            r
          ),
          nx = b;
        return { t: 'What comes next?', row, pics: 1, a: [nx, a, c] };
      }
    ],
    [
      r => {
        const a = int(5, 14, r),
          b = int(3, 9, r);
        return { t: `What is ${a} + ${b}?`, a: near(a + b, r).map(txt) };
      },
      r => {
        const a = int(9, 20, r),
          b = int(2, 8, r);
        return { t: `What is ${a} − ${b}?`, a: near(a - b, r).map(txt) };
      },
      r => {
        const a = int(2, 10, r),
          b = any([2, 5, 10], r);
        return { t: `What is ${a} × ${b}?`, a: near(a * b, r, 0, b === 2 ? 4 : b + 2).map(txt) };
      },
      r => {
        const a = int(2, 10, r) * 2;
        return { t: `What is half of ${a}?`, a: near(a / 2, r, 1).map(txt) };
      },
      r => {
        const a = any([10, 20], r),
          b = int(3, a - 3, r);
        return { t: `You have ${cash(a)}. A toy costs ${cash(b)}. How much is left?`, a: near(a - b, r, 1).map(cash) };
      },
      r => {
        const d = any([2, 3, 5, 10], r),
          s = d * int(1, 3, r);
        return { t: `${s}, ${s + d}, ${s + 2 * d}, ${s + 3 * d}. What comes next?`, a: near(s + 4 * d, r, 1, d + 2).map(txt) };
      },
      r => {
        const n = int(2, 5, r),
          c = int(2, 5, r);
        return { t: `One ice cream costs ${cash(c)}. How much do ${n} cost?`, a: near(n * c, r, 1, 4).map(cash) };
      }
    ],
    [
      r => {
        const a = int(6, 12, r),
          b = int(6, 12, r);
        return { t: `What is ${a} × ${b}?`, a: near(a * b, r, 0, 12).map(txt) };
      },
      r => {
        const a = int(4, 12, r),
          b = int(4, 12, r);
        return { t: `What is ${a * b} ÷ ${a}?`, a: near(b, r, 1, 4).map(txt) };
      },
      r => {
        const p = any([10, 20, 25, 50], r),
          n = int(2, 12, r) * 20;
        return { t: `What is ${p}% of ${n}?`, a: near((n * p) / 100, r, 1, 8).map(txt) };
      },
      r => {
        const c = int(6, 14, r),
          n = int(2, 3, r);
        return {
          t: `You buy ${n} books for ${cash(c)} each and pay with $50. How much change do you get?`,
          a: near(50 - n * c, r, 1, 6).map(cash)
        };
      },
      r => {
        const n = int(3, 6, r),
          e = int(12, 25, r);
        return { t: `${n} friends share ${cash(n * e)} equally. How much does each one get?`, a: near(e, r, 1, 5).map(cash) };
      },
      r => {
        const s = int(2, 6, r);
        return { t: `${s}, ${s * 2}, ${s * 4}, ${s * 8}. What comes next?`, a: near(s * 16, r, 1, 10).map(txt) };
      }
    ]
  ];

  // used: ids asked lately, so that nothing repeats soon
  function draw(level, used, r) {
    let q, id;
    const gen = r() < [0.42, 0.34, 0.3][level];
    if (gen) {
      const i = int(0, GEN[level].length - 1, r);
      q = GEN[level][i](r);
      id = level + 'g' + q.t;
    } else {
      const L = [PICS, MID, HARD][level];
      let i,
        n = 0;
      do i = int(0, L.length - 1, r);
      while (used.includes(level + 'q' + i) && n++ < 60);
      id = level + 'q' + i;
      q = level ? { t: L[i].t, a: L[i].a } : { t: L[i].t, pics: 1, a: [any(L[i].y, r), ...mix(L[i].n, r).slice(0, 2)] };
    }
    const right = q.a[0],
      a = mix(q.a, r),
      o = { id, t: q.t, a, k: a.indexOf(right) };
    if (q.pics) o.pics = 1;
    if (q.show) o.show = q.show;
    if (q.row) o.row = q.row;
    return o;
  }
  return { draw, name, PICS, MID, HARD, GEN, mix };
})();
