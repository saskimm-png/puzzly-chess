export interface SeedArticle {
  id: string;
  slug: string;
  category: "rules" | "openings" | "tactics" | "strategy" | "endgames" | "improvement";
  titleTr: string;
  titleEn: string;
  excerptTr: string;
  excerptEn: string;
  contentTr: string;
  contentEn: string;
  seoTitleTr: string;
  seoTitleEn: string;
  seoDescTr: string;
  seoDescEn: string;
}

export const SEED_ARTICLES: SeedArticle[] = [
  {
    id: "art_01",
    slug: "how-to-play-chess",
    category: "rules",
    titleTr: "Satranç Nasıl Oynanır? Sıfırdan Kapsamlı Rehber",
    titleEn: "How to Play Chess: Complete Beginner's Guide",
    excerptTr: "Tahta kurulumundan taşların hareketine, ilk hamleden şah mata kadar satrancın tüm temellerini net örneklerle öğrenin.",
    excerptEn: "Learn chess from scratch: board setup, how each piece moves, special rules, and how to checkmate your opponent.",
    seoTitleTr: "Satranç Nasıl Oynanır? Adım Adım Başlangıç Rehberi | PUZZLY CHESS",
    seoTitleEn: "How to Play Chess — Step-by-Step Guide | PUZZLY CHESS",
    seoDescTr: "Satranç tahtası düzeni, taşların hareketleri, rok, geçerken alma ve şah mat kurallarını uygulamalı öğrenin.",
    seoDescEn: "Master board setup, piece movements, castling, en passant, and checkmate with clear instructions on PUZZLY CHESS.",
    contentTr: `## Satranç Tahtası ve Dizilim

Satranç, 8 satır ve 8 sütundan oluşan 64 karelik bir tahta üzerinde iki oyuncu tarafından oynanır. Tahtayı yerleştirirken her iki oyuncunun da **sağ alt köşesindeki kare açık renkli** (beyaz) olmalıdır.

### Taşların Başlangıç Konumları
- **Kaleler** köşelere (a1, h1 ve a8, h8) yerleşir.
- **Atlar** kalelerin hemen yanına (b1, g1 ve b8, g8) konur.
- **Filler** atların yanına (c1, f1 ve c8, f8) yerleşir.
- **Vezir kendi rengindeki kareye** oturur: Beyaz vezir d1, siyah vezir d8 karesindedir.
- **Şah** vezirin yanındaki kalan kareye (e1 ve e8) konur.
- **Piyonlar** ikinci yatayda (Beyaz) ve yedinci yatayda (Siyah) duvar oluşturur.

## Her Taş Nasıl Hareket Eder?
1. **Şah:** Her yöne 1 kare gider. Tehdit altındaki kareye geçemez.
2. **Vezir:** Yatay, dikey ve çapraz yönde istediği kadar ilerler; en güçlü taştır.
3. **Kale:** Yatay ve dikey hatlarda düz ilerler (5 puan değerindedir).
4. **Fil:** Kendi rengindeki çaprazlarda sınırsız hareket eder (3 puan).
5. **At:** "L" biçiminde (2 kare + 1 kare dik) sıçrar ve taşların üzerinden atlayabilen tek taştır (3 puan).
6. **Piyon:** Düz 1 kare ilerler (ilk hamlede 2 kare), ancak çapraz yer (1 puan).

## Oyunun Amacı
Rakibin şahını **şah mat** etmektir. Şah tehdit altındayken kurtulabileceği hiçbir yasal hamle kalmamışsa oyun sona erer. Hemen [Akademi bölümümüzde](/learn) etkileşimli tahta üzerinde ilk dersinizi deneyebilirsiniz.`,
    contentEn: `## Setting Up the Chessboard

Chess is played between two players on a 64-square board arranged in an 8×8 grid. Always position the board so that each player has a **light square in the bottom-right corner**.

### Initial Piece Placement
- **Rooks** occupy the corners (a1, h1 and a8, h8).
- **Knights** sit beside the rooks (b1, g1 and b8, g8).
- **Bishops** sit next to the knights (c1, f1 and c8, f8).
- **The Queen goes on her own color**: White queen on d1 (light), Black queen on d8 (dark).
- **The King** stands beside the queen on e1 / e8.
- **Pawns** line up across the 2nd rank (White) and 7th rank (Black).

## How Each Piece Moves
1. **King:** Moves 1 square in any direction; never into check.
2. **Queen:** Moves any number of squares horizontally, vertically, or diagonally.
3. **Rook:** Moves along ranks and files (worth ~5 points).
4. **Bishop:** Moves along diagonals of a single color (worth ~3 points).
5. **Knight:** Jumps in an "L" shape (2+1 squares) and is the only piece able to leap over others (~3 points).
6. **Pawn:** Advances forward 1 square (or 2 on its first move) and captures diagonally forward.

## Winning the Game
The objective is **checkmate**: trapping the opponent's king so it is in check and has no legal escape. Practice these rules interactively inside the [PUZZLY CHESS Academy](/learn).`,
  },
  {
    id: "art_02",
    slug: "chess-rules-for-beginners",
    category: "rules",
    titleTr: "Yeni Başlayanlar İçin Satranç Kuralları ve Özel Durumlar",
    titleEn: "Chess Rules for Beginners: Castling, En Passant & Draws",
    excerptTr: "Rok şartları, geçerken alma (en passant), piyon terfisi, pat ve 50 hamle kuralı gibi resmi FIDE kurallarını netleştirin.",
    excerptEn: "Understand every official rule: castling restrictions, en passant, promotion, stalemate, threefold repetition, and the 50-move rule.",
    seoTitleTr: "Yeni Başlayanlar İçin Resmi Satranç Kuralları | PUZZLY CHESS",
    seoTitleEn: "Official Chess Rules for Beginners | PUZZLY CHESS",
    seoDescTr: "Rok ne zaman atılır? Geçerken alma ve pat nasıl oluşur? Tüm resmi satranç kuralları sade anlatımla.",
    seoDescEn: "Clear explanation of castling, en passant, pawn promotion, stalemate, and draw rules in official chess.",
    contentTr: `## Üç Özel Kural

### 1. Rok (Castling)
Şahı güvene almak ve kaleyi oyuna sokmak için aynı hamlede iki taşı hareket ettirdiğimiz tek hamledir. Şartları:
- Şah ve ilgili kale oyun boyunca hiç oynamamış olmalıdır.
- Aralarında başka taş bulunmamalıdır.
- Şah şu anda tehdit altında (şah çekilmiş) olmamalıdır.
- Şahın geçeceği ve konacağı kareler rakip taşların kontrolünde olmamalıdır.

### 2. Geçerken Alma (En Passant)
Bir piyon başlangıç karesinden iki kare sıçrayıp rakip piyonun hemen yanına gelirse, rakip **yalnızca hemen sonraki hamlede** bu piyonu sanki bir kare ilerlemiş gibi çaprazdan alabilir.

### 3. Piyon Terfisi
Son yataya ulaşan piyon aynı hamlede Vezir, Kale, Fil veya Ata dönüşmek zorundadır. Çoğunlukla en güçlü taş olan Vezir seçilir; ancak pattan kaçınmak için bazen At terfisi hayat kurtarır.

## Beraberlik Kuralları
- **Pat (Stalemate):** Sırası gelen oyuncunun şahı tehdit altında değilken yapabileceği hiçbir yasal hamlesi yoksa oyun berabere biter.
- **Üç Kez Konum Tekrarı:** Aynı pozisyon aynı oyuncunun sırası ve aynı yasal haklarla tahtada üç kez oluşursa beraberlik talep edilebilir.
- **Yetersiz Materyal:** İki tarafta da mat yapabilecek taş kalmamışsa (ör. Şah+At vs Şah) oyun otomatik beraberedir.
- **50 Hamle Kuralı:** Piyon sürüşü veya taş alış olmadan 50 tam hamle geçerse beraberlik istenebilir.`,
    contentEn: `## Three Essential Special Rules

### 1. Castling
Castling is the only move where two pieces move at once—tucking your king into safety while activating a rook. Conditions:
- Neither the king nor the chosen rook has moved earlier in the game.
- All squares between them are empty.
- The king is not currently in check, nor does it pass through or land on an attacked square.

### 2. En Passant
If a pawn advances two squares from its starting rank and lands directly beside an enemy pawn, the enemy pawn may capture it **on the very next move only**, moving diagonally behind it as though it had moved one square.

### 3. Pawn Promotion
Any pawn reaching the 8th rank (1st for Black) must immediately transform into a Queen, Rook, Bishop, or Knight.

## Official Draw Conditions
- **Stalemate:** The side to move is NOT in check and has no legal moves.
- **Threefold Repetition:** The exact same position with the same castling/en-passant rights occurs three times.
- **Insufficient Material:** Neither side can force checkmate (e.g., King + Bishop vs King).
- **Fifty-Move Rule:** 50 consecutive full moves pass with no pawn advance and no capture.`,
  },
  {
    id: "art_03",
    slug: "chess-openings-guide",
    category: "openings",
    titleTr: "Satranç Açılışları: Altın Prensipler ve En Popüler Sistemler",
    titleEn: "Chess Openings Guide: Principles & Core Systems",
    excerptTr: "Açılış ezberlemek yerine merkez kontrolü, hızlı gelişim ve güvenli şah prensipleriyle İtalyan, Sicilya ve Vezir Gambiti'ni kavrayın.",
    excerptEn: "Stop memorizing blindly. Understand center control, rapid development, and key ideas behind the Italian Game, Sicilian, and Queen's Gambit.",
    seoTitleTr: "Satranç Açılışları Rehberi | PUZZLY CHESS",
    seoTitleEn: "Chess Openings Guide: Core Principles | PUZZLY CHESS",
    seoDescTr: "İtalyan Açılışı, Ruy Lopez, Sicilya Savunması ve Vezir Gambiti'nin arkasındaki stratejik fikirleri öğrenin.",
    seoDescEn: "Learn the strategic ideas behind the Italian Game, Ruy Lopez, Sicilian Defense, Caro-Kann, and Queen's Gambit.",
    contentTr: `## Açılışta 3 Altın Kural
1. **Merkezi Kontrol Et:** e4, d4, e5, d5 karelerine piyon ve taşlarla baskı kur.
2. **Hafif Taşları Geliştir:** Atları ve filleri erken oyuna sok; aynı taşı açılışta sebepsiz yere iki kez oynama.
3. **Şahı Güvene Al:** Genellikle ilk 10 hamle içinde rok at ve veziri erken maceralara sokma.

## Temel Açılış Aileleri
- **İtalyan Açılışı (1.e4 e5 2.Af3 Ac6 3.Fc4):** Doğrudan zayıf f7 karesini hedefler, hızlı gelişim ve keskin taktikler üretir.
- **İspanyol Açılışı / Ruy Lopez (3.Fb5):** Merkezdeki e5 savunucusuna uzun vadeli baskı kurar; ustaların favorisidir.
- **Sicilya Savunması (1.e4 c5):** Siyahın en savaşçı yanıtıdır; asimetrik yapı sayesinde iki taraf da kazanmak için oynar.
- **Caro-Kann ve Fransız Savunmaları:** Sağlam piyon zinciri kurarak d5 darbesine hazırlanan disiplinli savunmalardır.
- **Vezir Gambiti (1.d4 d5 2.c4):** Merkez üstünlüğü ve konumsal baskı arayan oyuncular için klasik tercihtir.`,
    contentEn: `## The 3 Golden Opening Principles
1. **Fight for the Center:** Influence e4, d4, e5, and d5 with pawns and minor pieces.
2. **Develop Minor Pieces Rapidly:** Bring knights and bishops into active squares before launching flank attacks.
3. **Castle Early:** Tuck your king away and connect your rooks instead of chasing pawns with your queen.

## Essential Opening Families
- **Italian Game (1.e4 e5 2.Nf3 Nc6 3.Bc4):** Pressures f7 immediately and creates lively tactical battles.
- **Ruy Lopez (3.Bb5):** Applies lasting strategic pressure to Black's center.
- **Sicilian Defense (1.e4 c5):** Black's sharpest asymmetrical reply, fighting for the d4 square.
- **Queen's Gambit (1.d4 d5 2.c4):** Classical positional chess targeting central dominance.`,
  },
  {
    id: "art_04",
    slug: "chess-tactics-mastery",
    category: "tactics",
    titleTr: "Satranç Taktikleri: Çatal, Açmaz, Şiş ve Açarak Saldırı",
    titleEn: "Chess Tactics Mastery: Forks, Pins, Skewers & Discovered Attacks",
    excerptTr: "Maçların büyük bölümünü taktik farkındalık belirler. En kritik 6 taktik motifi tanıyın ve puanınızı hızla yükseltin.",
    excerptEn: "Most games are decided by tactics. Learn to spot forks, pins, skewers, discovered attacks, and deflection instantly.",
    seoTitleTr: "Satranç Taktikleri Rehberi | PUZZLY CHESS",
    seoTitleEn: "Chess Tactics Mastery Guide | PUZZLY CHESS",
    seoDescTr: "Çatal, açmaz, şiş, açarak saldırı, saptırma ve ara hamle (zwischenzug) taktiklerini öğrenin.",
    seoDescEn: "Master forks, pins, skewers, discovered attacks, and zwischenzug tactics on PUZZLY CHESS.",
    contentTr: `## Taktik Nedir?
Strateji uzun vadeli plandır; **taktik** ise 1 ila 5 hamlelik zorunlu hesaplamalarla materyal veya mat kazandıran keskin manevralardır.

### Başlıca Taktik Motifler
- **Çatal (Fork):** Tek bir taşın aynı anda iki veya daha fazla değerli hedefe saldırmasıdır. Atlar en sinsi çatal taşlarıdır.
- **Açmaz (Pin):** Değerli bir taşın önündeki taşın, arka sıradaki şah veya vezir uğruna kımıldayamamasıdır.
- **Şiş (Skewer):** Açmazın tersidir; değerli taş tehdit edilir, kaçınca arkasındaki taş düşer.
- **Açarak Saldırı:** Bir taş oynar ve arkasındaki kale, fil veya vezirin hattını açar. Çifte şah ise yalnızca şah hamlesiyle savunulabilir!
- **Saptırma ve Savunmacıyı Yok Etme:** Kritik bir kareyi tutan rakip taşı görevinden uzaklaştırmak.
- **Ara Hamle (Zwischenzug):** Rakibin beklediği otomatik geri alma hamlesi yerine araya beklenmedik bir şah veya tehdit sıkıştırmak.

Günlük taktik pratiği için [Bulmacalar](/puzzles) sayfasını kullanın.`,
    contentEn: `## Tactics Decide Games
Strategy sets the stage, while **tactics** cash in the advantage through forcing sequences.

### Core Tactical Motifs
- **Fork:** One piece attacks two targets simultaneously.
- **Pin:** A piece cannot safely move because a higher-value piece (or king) sits behind it.
- **Skewer:** The reverse of a pin—force a king or queen to move and capture what stands behind it.
- **Discovered Attack:** Move one piece to uncover an attack from a rook, bishop, or queen behind it.
- **Deflection & Zwischenzug:** Pull an overworked defender off its duty, or insert an unexpected in-between check before recapturing.

Practice all of these daily in our [Puzzles Arena](/puzzles).`,
  },
  {
    id: "art_05",
    slug: "how-to-solve-chess-puzzles",
    category: "improvement",
    titleTr: "Satranç Bulmacaları Nasıl Doğru Çözülür?",
    titleEn: "How to Solve Chess Puzzles Methodically",
    excerptTr: "Tahmin ederek hamle denemek yerine aday hamleleri, şah-alış-tehdit sırasıyla sistemli hesaplamayı öğrenin.",
    excerptEn: "Stop guessing moves. Use the Checks-Captures-Threats checklist to solve tactical puzzles accurately.",
    seoTitleTr: "Satranç Bulmacası Çözme Teknikleri | PUZZLY CHESS",
    seoTitleEn: "How to Solve Chess Puzzles Methodically | PUZZLY CHESS",
    seoDescTr: "Şahlar, alışlar ve tehditler yöntemiyle taktik görme hızınızı artırın.",
    seoDescEn: "Improve calculation and tactical vision using structured candidate-move analysis.",
    contentTr: `## Tahmin Etme, Hesapla!
Birçok oyuncu bulmacalarda ilk gözüne çarpan hamleyi oynar. Gerçek gelişim için **en az iki hamle sonrasını kafanda görmeden** tahtaya dokunma.

### Ş.A.T. Kontrol Listesi (Checks - Captures - Threats)
1. **Şah Çekişler (Checks):** Rakip şaha doğrudan şah çeken tüm yasal hamlelere bak; çünkü rakibin yanıt hakları en kısıtlıdır.
2. **Taş Alışlar (Captures):** Hangi taşlar korunmasız veya az korunuyor? Hangi takaslar savunmayı bozar?
3. **Doğrudan Tehditler (Threats):** Mat tehdidi veya çatal oluşturan sessiz ama zorlayıcı hamleler var mı?

PUZZLY CHESS bulmaca modunda her doğru ve yanlış denemeniz puanınıza ve günlük serinize işlenir; böylece gerçek gelişiminizi ölçebilirsiniz.`,
    contentEn: `## Calculate Before You Click
The single biggest habit that builds tactical skill is **visualizing the reply before moving**.

### The CCT Checklist
1. **Checks:** Always examine every forcing check first—they give your opponent the fewest options.
2. **Captures:** Look for loose, undefended, or overloaded pieces.
3. **Threats:** Check quiet moves that create an unstoppable mate or double attack.

Every puzzle on PUZZLY CHESS tracks your solving speed, rating, and daily streak.`,
  },
  {
    id: "art_06",
    slug: "essential-checkmate-patterns",
    category: "tactics",
    titleTr: "Her Satranççının Bilmesi Gereken Mat Kalıpları",
    titleEn: "Essential Checkmate Patterns Every Player Should Know",
    excerptTr: "Arka sıra matı, boğmaca matı, Arap matı ve Anastasia matı gibi klasik bitiriş desenlerini hafızanıza kazıyın.",
    excerptEn: "Recognize back-rank, smothered, Arabian, and Anastasia checkmate patterns in real games.",
    seoTitleTr: "Temel Şah Mat Kalıpları | PUZZLY CHESS",
    seoTitleEn: "Essential Checkmate Patterns | PUZZLY CHESS",
    seoDescTr: "Arka sıra matı, boğmaca matı, Arap matı ve merdiven matı örnekleriyle bitiriciliğinizi güçlendirin.",
    seoDescEn: "Master back-rank, smothered, Arabian, and ladder checkmates to finish winning attacks.",
    contentTr: `## Mat Kalıplarını Tanımak Neden Önemlidir?
Ustalar her matı sıfırdan hesaplamaz; tanıdık geometrik desenleri görünce refleks olarak yakalarlar.

1. **Arka Sıra Matı:** Rok atmış şahın önündeki üç piyon kendi kaçışını kapatmışsa, kale veya vezir 8. yataya inip mat eder. *Önlem:* Uygun zamanda h3/h6 ile "hava deliği" (luft) açın.
2. **Boğmaca Matı:** Şah kendi taşlarıyla çevriliyken bir At ile verilen kurtuluşsuz mattır.
3. **Arap Matı:** Köşedeki şaha karşı Kale ve Atın mükemmel işbirliğidir; at kaleyi korurken kaçış karesini de keser.
4. **Anastasia Matı:** At kenar dikeydeki kaçışı tutarken, kale yan dikeyden şahı mat eder.
5. **Merdiven Matı:** İki kale veya kale+vezir ile şahı sıra sıra tahtanın kenarına iterek yapılan temiz oyunsonu matıdır.`,
    contentEn: `## Pattern Recognition Wins Games
Strong players spot mating nets instantly because they recognize the geometry:

1. **Back-Rank Mate:** A castled king trapped behind its own unmoved pawns falls to a rook or queen on the back rank.
2. **Smothered Mate:** A knight checkmates a king boxed in completely by its own pieces.
3. **Arabian Mate:** Rook + Knight trapping a cornered king.
4. **Anastasia's Mate:** A knight guards escape squares on the g/b file while a rook delivers mate on the h/a file.
5. **Ladder Mate:** Two heavy pieces alternate checks to drive the king to the edge.`,
  },
  {
    id: "art_07",
    slug: "playing-online-chess-effectively",
    category: "improvement",
    titleTr: "Çevrimiçi Satranç Oynarken Hızlı Gelişim Stratejisi",
    titleEn: "How to Improve Faster Playing Online Chess",
    excerptTr: "Doğru zaman kontrolünü seçmekten maç sonrası yapay zeka analizini verimli kullanmaya kadar pratik öneriler.",
    excerptEn: "Choose the right time controls, avoid tilt, and use post-game AI analysis to eliminate recurring mistakes.",
    seoTitleTr: "Çevrimiçi Satrançta Gelişim Rehberi | PUZZLY CHESS",
    seoTitleEn: "Playing Online Chess Effectively | PUZZLY CHESS",
    seoDescTr: "Rapid ve Blitz farkları, zaman yönetimi ve Stockfish maç analiziyle seviye atlayın.",
    seoDescEn: "Balance Rapid games, clock management, and AI post-game reviews to climb rating ladders.",
    contentTr: `## Çevrimiçi Satrançta Puan Nasıl Yükselir?
- **Rapid (10+0 veya 15+10) Oynayın:** Bullet hız için eğlencelidir ama düşünme kasını geliştiren asıl tempo Rapid'dir.
- **Her Maçı Analiz Edin:** Kaybettiğiniz veya kazandığınız maçtan hemen sonra PUZZLY CHESS'in **Yapay Zeka Analizi** sekmesini açın. Yalnızca en büyük 2 hatanıza odaklanın: "Burada neden bu hatayı yaptım?"
- **Zaman Baskısını Yönetin:** Ek süreli (3+2 veya 10+5) maçlar son saniye şans faktörünü azaltıp gerçek satranç kalitesini öne çıkarır.
- **Arkadaşlarla Özel Odada Pratik Yapın:** Yeni öğrendiğiniz bir açılışı PIN odasında arkadaşınıza karşı risksiz şekilde test edin.`,
    contentEn: `## Turning Online Games into Real Rating Gains
- **Prioritize Rapid (10+0 or 15+10):** Bullet trains mouse speed; Rapid builds deep calculation.
- **Review Every Game:** Immediately open PUZZLY CHESS Post-Game AI Review after finishing. Study your 2 biggest mistakes to spot recurring habits.
- **Play with Increment:** Modes like 3+2 or 10+5 reward accurate endgames over flagging.
- **Test Ideas in PIN Rooms:** Use private friend rooms to practice new openings stress-free.`,
  },
  {
    id: "art_08",
    slug: "positional-chess-strategy",
    category: "strategy",
    titleTr: "Konumsal Satranç Stratejisi: Piyon Yapısı ve Zayıf Kareler",
    titleEn: "Positional Chess Strategy: Pawn Structure & Outposts",
    excerptTr: "Taktik fırsatlar olmadığında ne oynanır? Açık hatlar, zayıf kareler, iyi-kötü fil ve en kötü taşın iyileştirilmesi.",
    excerptEn: "What to do when there are no tactics: open files, outposts, good vs bad bishops, and improving your worst piece.",
    seoTitleTr: "Konumsal Satranç Stratejisi | PUZZLY CHESS",
    seoTitleEn: "Positional Chess Strategy Guide | PUZZLY CHESS",
    seoDescTr: "Piyon yapısı, ileri karakollar, açık dikeyler ve taş aktivitesi ilkelerini öğrenin.",
    seoDescEn: "Learn positional chess concepts: outposts, open files, pawn weaknesses, and piece activity.",
    contentTr: `## "Taktik Yokken Ne Oynamalıyım?"
Büyükustalar sakin pozisyonlarda şu 4 soruyu sorar:
1. **En Kötü Taşım Hangisi?** Kenarda sıkışmış bir atı veya pasif bir kaleyi merkeze taşıyın.
2. **Açık Dikeyler Kimin Kontrolünde?** Kaleler piyonların bulunmadığı açık veya yarı açık hatları sever.
3. **İleri Karakol (Outpost) Var mı?** Rakip piyonların kovamayacağı merkezi bir kareye (ör. d5 veya e5) at yerleştirmek büyük üstünlük sağlar.
4. **Kötü Filimi Değişebilir miyim?** Merkez piyonlarınızla aynı renkteki fil sıkışmışsa, rakibin aktif taşıyla değişmeyi düşünün.`,
    contentEn: `## Strategic Thinking When Tactics Aren't Available
Ask yourself these four positional questions:
1. **Which is my worst-placed piece?** Improve your least active knight, bishop, or rook.
2. **Who owns the open files?** Place rooks on open or half-open files to penetrate the 7th rank.
3. **Are there central outposts?** Plant knights on squares that enemy pawns can never attack.
4. **Are my pawns creating permanent holes?** Every pawn move leaves squares behind—push pawns with purpose.`,
  },
  {
    id: "art_09",
    slug: "chess-endgame-basics",
    category: "endgames",
    titleTr: "Oyunsonu Temelleri: Şah Aktivitesi ve Opozisyon",
    titleEn: "Chess Endgame Basics: King Activity & Opposition",
    excerptTr: "Oyunsonunda şah bir saldırı taşına dönüşür. Opozisyon, geçer piyonlar ve temel kale oyunsonu kurallarını öğrenin.",
    excerptEn: "In the endgame, your king becomes a fighting piece. Master opposition, passed pawns, and rook endgame principles.",
    seoTitleTr: "Satranç Oyunsonu Temelleri | PUZZLY CHESS",
    seoTitleEn: "Chess Endgame Basics | PUZZLY CHESS",
    seoDescTr: "Opozisyon, kare kuralı, geçer piyon ve Tarrasch kale kuralı ile oyunsonu kazançlarını kaçırmayın.",
    seoDescEn: "Convert winning advantages with king activity, opposition, passed pawns, and active rooks.",
    contentTr: `## Oyunsonunda Kurallar Değişir
Açılış ve oyun ortasında sakladığımız **Şah**, taşlar azaldığında yaklaşık 4 piyon gücünde aktif bir savaşçıya dönüşür!

### Temel Oyunsonu İlkeleri
- **Şahı Merkeze Koş:** Piyonları korumak ve rakip piyonlara saldırmak için şahı hemen merkeze getirin.
- **Opozisyon:** İki şah arasında tek kare boşluk varken hamle sırası rakipteyse opozisyon sizdedir; rakip şah geri çekilmek zorunda kalır.
- **Geçer Piyonu İt:** Önünde ve yan dikeylerinde rakip piyon kalmamış piyonu destekleyin; rakibin taşlarını bağlayacaktır.
- **Tarrasch Kuralı:** Kale oyunsonlarında kaleyi hem kendi hem de rakibin geçer piyonunun **arkasına** koyun.`,
    contentEn: `## The Endgame Mindset
Once queens come off the board, **your king becomes a powerhouse** worth ~4 points in fighting strength.

### Fundamental Endgame Rules
- **Centralize the King Immediately:** Passive kings lose endgames.
- **Seize the Opposition:** Stand directly opposite the enemy king with one square between—whoever doesn't have to move holds the advantage.
- **Push Passed Pawns:** Passed pawns must be pushed and supported to tie down enemy defenders.
- **Rooks Belong Behind Passed Pawns:** Both yours and your opponent's!`,
  },
];
