/** 20 Dolar Challenge konuları */
export interface Topic {
  title: string
  /** Hem oyuncuların görevi hem AI hakemin ölçütü */
  goal: string
  /** İyi, tuhaf ve işe yaramaz ürünler karışık olsun: pazarlığı eğlenceli yapan bu */
  items: string[]
}

export const MIN_ITEMS_PER_PLAYER = 2

const topic = (title: string, goal: string, items: string): Topic => ({ title, goal, items: items.split(',') })

export const TOPIC_PACKS: { name: string; topics: Topic[] }[] = [
  {
    name: 'Yılbaşı',
    topics: [
      topic(
        'Yılbaşı sofrası',
        'Misafirlerin yıllarca anlatacağı yılbaşı sofrasını kur.',
        'Fırında hindi,İç pilav,Yaprak sarma,Çiğ köfte,Lahmacun kulesi,Mantı,Rus salatası,Midye dolma,Kestane,Fıstıklı baklava,Üç katlı pasta,Peynir tabağı,Sigara böreği,Çikolata şelalesi,Dünden kalan makarna,Yanmış börek,Tek bir turşu,Diyet kraker,Komşunun getirdiği gizemli tencere,Sadece ekmek',
      ),
      topic(
        'Efsane yılbaşı gecesi',
        'Kimsenin erken kalkmak istemeyeceği yılbaşı gecesini planla.',
        'Canlı orkestra,Çatı katı manzarası,Dev tombala,Havai fişek gösterisi,Sıcak çikolata çeşmesi,Karaoke sahnesi,Kar yağışı garantisi,Şömine,Kostüm partisi,Fotoğraf kabini,Buz pateni pisti,Herkese hediye,Sabah çorbası,Ertesi gün tatil,Elektrik kesintisi,Televizyonda tekrar bölüm,Sadece bir sandalye,Erken yatan ev sahibi,Şikayetçi alt komşu,Bitmiş telefon şarjları',
      ),
      topic(
        'Yeni yılda yeni hayat',
        '2027 için kendine en iyi hayatı satın al.',
        'Haftada dört gün iş,Deniz kenarında ev,Hiç bitmeyen şarj,Sınırsız uçak bileti,Kişisel aşçı,Trafiğe takılmamak,Sekiz saat kesintisiz uyku,Yeni bir dil bilmek,Sadık bir köpek,Her gün mükemmel saç,Sırrını tutan arkadaşlar,Kilo almadan yemek,Çalışan bir spor üyeliği,Bol zaman,Her gün pazartesi,Sürekli çalan alarm,Tek çorap koleksiyonu,Bitmeyen aile grubu mesajları,Yavaş internet,Bir yıllık fal aboneliği',
      ),
      topic(
        'Süper kardan adam',
        'Mahallenin en havalı kardan adamını yap.',
        'Silindir şapka,Güneş gözlüğü,Elmas düğmeler,Havuç burun,Roketli kızak,Kırmızı pelerin,Işıklı atkı,Buzdan taç,Altın baston,Penguen yardımcı,Disko topu kafa,Elektro gitar,Kaykay,Dev bıyık,Patlıcan burun,Plastik poşet şapka,Tek eldiven,Eski paspas saç,Yarım erimiş gövde,Muz kollar',
      ),
    ],
  },
  {
    name: 'Hayatta kal',
    topics: [
      topic(
        'Zombi istilası',
        'Otuz gün boyunca zombilerden sağ çıkacak seti kur.',
        'Zırhlı karavan,Çelik kapılı sığınak,Bir yıllık konserve,Eğitimli kurt köpeği,Şövalye zırhı,Dev mancınık,Su arıtma cihazı,Doktor arkadaş,Sessiz spor ayakkabı,Telsiz,Güneş paneli,Tırmanma halatı,Trambolin,Bir kamyon patlamış mısır,Megafon,Topuklu ayakkabı,Lavanta kokulu mum,Sürekli çalan zil,Oyuncak kılıç,Uykucu bir nöbetçi',
      ),
      topic(
        'Issız ada',
        'Adada hem hayatta kal hem keyif yap.',
        'Usta balıkçı,Dev çadır,Uydu telefonu,Sınırsız içme suyu,Çakmak,Olta takımı,Hamak,Gemi kaptanı,Konuşan papağan,Bıçak seti,İlk yardım çantası,Şişme bot,Gitar,Sınırsız hindistan cevizi,Saç kurutma makinesi,Kar botu,Bitmiş pil,Kravat koleksiyonu,Delik şemsiye,Kum torbası',
      ),
      topic(
        'Uzaylılar geldi',
        'Dünyayı kurtaracak karşılama ekibini kur. Savaş ya da dostluk, sana kalmış.',
        'Her dili bilen tercüman,Dev robot,Türk kahvesi ve lokum,Halay ekibi,Işın kalkanı,Çocuk dahi,Işınlanma cihazı,Süper zeki kedi,Diplomat babaanne,Uzay gemisi,Hipnoz gözlüğü,Dünyanın en iyi aşçısı,Zaman makinesi,Barış şarkısı korosu,Alüminyum folyo şapka,Su tabancası,Bozuk megafon,Uzaylılardan korkan rehber,Karton kalkan,Pazarlıkçı emlakçı',
      ),
      topic(
        'Perili köşkte bir gece',
        'Sabaha kadar köşkte kalacak ekibi ve ekipmanı seç.',
        'Hayalet avcısı,Dev el feneri,Cesur bir kedi,Gizli geçit haritası,Sarımsak kolyesi,Şakacı bir hayalet dost,Uyku tulumu,Dua eden anneanne,Gece görüş gözlüğü,Kaçış motosikleti,Sihirli ayna,Termos dolusu çay,Eski büyü kitabı,Gürültü önleyici kulaklık,Gıcırdayan ayakkabı,Titreyen arkadaş,Tek kibrit,Kukla koleksiyonu,Kapıyı kilitleyen uşak,Korku filmi maratonu',
      ),
    ],
  },
  {
    name: 'Tasarla',
    topics: [
      topic(
        'Kendi canavarını yap',
        'En korkunç ya da en sevimli canavarı parçalardan oluştur.',
        'Aslan başı,Ejderha kanatları,Ahtapot kolları,Kaplan pençeleri,Timsah kuyruğu,Kaplumbağa kabuğu,Alev püskürten ağız,Kelebek kanatları,Geyik boynuzları,Dev baykuş gözleri,Buz nefesi,Yünlü mamut kürkü,Çita bacakları,Işık saçan deri,Tavşan kulakları,Tavuk bacakları,Pembe tütü,Hamster yanakları,Penguen yürüyüşü,Civciv sesi',
      ),
      topic(
        'Rüya ev',
        'Herkesin kapısında kuyruk olacağı evi kur.',
        'Çatıda sonsuzluk havuzu,Sinema salonu,Gizli kütüphane,Odalar arası kaydırak,Ağaç ev,Akvaryum duvar,Robot temizlikçi,Kış bahçesi,Dondurma makinesi,Oyun salonu,Şömineli banyo,Helikopter pisti,Kendi kendini toplayan yatak,Sihirli buzdolabı,Penceresiz salon,Bitmeyen tadilat,Pembe halı kaplı mutfak,Yalnızca merdivenden oluşan oda,Horoz alarmı,Alaturka asansör',
      ),
      topic(
        'Çılgın araba',
        'Yarışı da trafiği de sallayacak aracı topla.',
        'Roket motoru,Uçma modu,Canavar kamyon tekerlekleri,Altın kaplama,Elmas farlar,Görünmezlik düğmesi,İçinde jakuzi,Köpekbalığı yüzgeci,Neon ışıklar,Denizaltı modu,Dev hoparlörler,Kelebek kapılar,Ejderha desenli kaporta,Tavandan lazer,Ahşap tekerlek,Bebek arabası direksiyonu,Pedal,Sürekli çalan korna,Pelüş kaplama,Tek koltuk',
      ),
      topic(
        'Süper kahraman',
        'Şehri kurtaracak ve afişte iyi duracak kahramanı yarat.',
        'Uçma gücü,Zamanı durdurmak,Işıktan zırh,Işınlanma,Hayvanlarla konuşmak,Süper hız,Yıldırım çekici,Altın pelerin,Zihin okuma,Şekil değiştirme,Sadık ejderha,Görünmezlik,Yanardağ yumruğu,Gizli üs,Terlik fırlatma ustalığı,Süper hapşırık,Islak çorap kostümü,Yalnızca salı günleri çalışan güç,Yavaş çekim koşu,Karton maske',
      ),
      topic(
        'Kendi ülken',
        'Herkesin taşınmak isteyeceği ülkeyi kur.',
        'Üç gün hafta sonu,Çikolata nehri,Ücretsiz dondurma,Sonsuz bahar,Kaleden saray,Uçan toplu taşıma,Panda ordusu,Zorunlu öğle uykusu,Deniz manzarası herkese,Her gün konser,Bedava kahvaltı,Sihirli orman,Dev lunapark,Kedilerin yönettiği meclis,Sürekli yağmur,Yalnızca fısıldamak serbest,Çorapla sandalet üniforması,Gülmek vergisi,Tek kanallı televizyon,Sabah altıda milli marş',
      ),
    ],
  },
  {
    name: 'Yemek',
    topics: [
      topic(
        'Dünyanın en iyi pizzası',
        'Tek dilimi bile kavga çıkaracak pizzayı yap.',
        'Odun ateşi,Bol mozzarella,Trüf mantarı,Kenarı peynir dolgulu hamur,Sucuk,Karamelize soğan,Kavurma,Taze fesleğen,Altın varak,Acı bal,Köz biber,Burrata,Çıtır pastırma,Sarımsaklı tereyağı,Ananas,Muz dilimleri,Bamya,Çikolata sosu,Dondurma topu,Karpuz kabuğu',
      ),
      topic(
        'Gece üç atıştırması',
        'Gece üçte mutfağa giren birini mutlu edecek menüyü kur.',
        'Kaşarlı tost,Islak hamburger,Kokoreç,Çiğ köfte dürüm,Dünkü pizza,Mercimek çorbası,Çıtır patates,Soğuk baklava,Sahanda sucuklu yumurta,Erişte,Dondurma kovası,Kumpir,Nutellalı ekmek,Midye dolma,Haşlanmış brokoli,Kuru galeta,Bir kaşık salça,Ilık ayran,Tek zeytin,Boş kavanoz',
      ),
      topic(
        'Efsane serpme kahvaltı',
        'Masaya sığmayan pazar kahvaltısını topla.',
        'Taş fırın simidi,Van otlu peyniri,Kaymak ve bal,Menemen,Sucuklu yumurta,Gözleme,Pişi,Semaver çayı,Kavurmalı yumurta,Ev reçelleri,Sıkma portakal suyu,Muhlama,Boğaz manzarası,Sınırsız çay,Soğumuş çay,Bayat poğaça,Tek dilim salam,Üç günlük domates,Garsonun unuttuğu sipariş,Yapış yapış masa',
      ),
    ],
  },
  {
    name: 'Bizden',
    topics: [
      topic(
        'Efsane düğün',
        'Yıllarca videosu izlenecek düğünü kur.',
        'Boğazda yalı,Davul zurna ekibi,Kırk kişilik halay,Beş katlı pasta,Havai fişek,Beyaz atlı giriş,Sınırsız içli köfte,Ünlü şarkıcı,Drone çekimi,Altın yağmuru,Buz heykeli,Gece yarısı çorbacısı,Uçan balonla gelin girişi,Dansçı dede,Bozuk mikrofon,Uzun konuşma yapan dayı,Plastik sandalye,Kuru pasta,Kayıp yüzük,Yağmurda kır düğünü',
      ),
      topic(
        'Rüya apartman',
        'Birlikte yaşamak isteyeceğin apartmanı kur.',
        'Her gün börek yapan komşu,Çalışan asansör,Teras bahçesi,Doktor komşu,Sessiz üst kat,Kargo teslim alan görevli,Bedava otopark,Tamirci komşu,Çatıda sinema,Apartman kedisi,Aidat yok,Ortak hamam,Usta aşçı komşu,Güneş alan daireler,Matkap seven komşu,Sabah yedide halı silkeleyen teyze,Bitmeyen toplantı,Bozuk asansör,Davul çalan çocuk,Kapı dinleyen komşu',
      ),
      topic(
        'Efsane tatil',
        'Fotoğraflarını görenlerin kıskanacağı tatili planla.',
        'Özel jet,Denize sıfır villa,Kapadokya balonu,Mavi tur teknesi,Kuzey ışıkları,Kişisel aşçı,Çölde yıldızlı kamp,Dalış dersi,Sahilde konser,Telefonsuz bir hafta,Masaj,Safari,Kar altında kaplıca,Sınırsız açık büfe,Kayıp bavul,Yan odada tadilat,Horlayan oda arkadaşı,Her gün müze turu,Güneş yanığı,Otobüste orta koltuk',
      ),
      topic(
        'İlk buluşma',
        'İkinci buluşmayı garantileyecek ilk buluşmayı planla.',
        'Teknede akşam yemeği,Yıldızların altında sinema,Komik garson,Canlı keman,Köpek yavrusu,Çikolatalı sufle,Lunaparkta dönme dolap,Kusursuz saç günü,Spontane dans,Yağmurda tek şemsiye,Sahafta gezinti,Gün batımı,Birlikte çömlek yapmak,Sürpriz konser,Eski sevgiliyle karşılaşma,Sarımsaklı döner,Annenin arayıp durması,Fermuar kazası,Unutulan cüzdan,Kendini anlatan üç saat',
      ),
    ],
  },
]

export const TOPICS = TOPIC_PACKS.flatMap((p) => p.topics)
