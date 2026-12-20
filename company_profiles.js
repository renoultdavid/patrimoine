// Présentations éditoriales professionnelles des 90 sociétés suivies
// (Top 50 S&P 500, Top 20 MSCI World hors US, Top 20 Émergents)
// Indexées par ticker Yahoo Finance pour une correspondance fiable partout dans l'app.

window.COMPANY_PROFILES = {
  // ==================== TOP 50 S&P 500 ====================
  AAPL:
    "Conçue autour de l'écosystème iPhone, Mac, iPad et Watch, Apple tire une rentabilité record de ses services (App Store, iCloud, Apple Pay, streaming). Sa force repose sur une fidélité client exceptionnelle, un fort pouvoir de fixation des prix et des rachats d'actions massifs financés par un cash-flow colossal. Fondée en 1976 en Californie, elle reste l'un des piliers mondiaux du S&P 500.",
  NVDA:
    "Leader incontesté des puces graphiques (GPU) et de la plateforme logicielle CUDA, Nvidia est le cœur matériel de la révolution de l'intelligence artificielle. Ses data centers fournissent la quasi-totalité des géants du cloud pour entraîner et déployer les grands modèles d'IA, générant des marges brutes hors normes et une croissance spectaculaire des bénéfices.",
  MSFT:
    "Empire logiciel diversifié combinant Windows, Microsoft 365, Azure (numéro 2 mondial du cloud), LinkedIn et Xbox. Microsoft monétise massivement l'IA en entreprise via Copilot et sa participation stratégique dans OpenAI. Son modèle d'abonnement récurrent lui assure une visibilité, une stabilité et une qualité de bilan rares parmi les méga-capitalisations.",
  AMZN:
    "Géant hybride mêlant le e-commerce mondial (logistique ultrarapide et abonnements Prime), la publicité numérique à forte marge et surtout AWS, leader mondial du cloud computing qui génère l'essentiel de son profit opérationnel. Amazon réinvestit en permanence ses flux de trésorerie dans l'automatisation, l'IA et ses infrastructures cloud.",
  GOOGL:
    "Maison mère de Google Search, YouTube, Android, Chrome et Google Cloud, Alphabet domine la recherche en ligne et la vidéo mondiale. La publicité ciblée finance massivement ses avancées en intelligence artificielle (Gemini), ses puces TPU propriétaires et ses paris technologiques (Waymo, robotaxis), le tout adossé à une trésorerie nette considérable.",
  META:
    "Propriétaire de Facebook, Instagram, WhatsApp et Messenger, Meta touche plus de 3 milliards de personnes chaque jour. Ses revenus proviennent presque exclusivement de la publicité numérique, optimisée par l'IA pour maximiser les conversions. Le groupe investit aussi massivement dans les modèles IA open source (Llama) et la réalité augmentée.",
  AVGO:
    "Pilier essentiel des semi-conducteurs et des logiciels d'infrastructure (VMware), Broadcom conçoit des puces réseau haute vitesse et des accélérateurs IA sur mesure pour les hyperscalers. Réputée pour sa discipline financière, ses marges opérationnelles exceptionnelles et la croissance régulière de son dividende, elle joue un rôle clé dans les centres de données modernes.",
  TSLA:
    "Pionnier du véhicule électrique, Tesla se positionne désormais comme un acteur d'IA appliquée, de robotique et de stockage d'énergie (Megapack). Son intégration verticale (Gigafactories, réseau Supercharger, conduite autonome FSD) lui confère une avance industrielle majeure, au prix d'une volatilité boursière nettement supérieure à la moyenne du marché.",
  "BRK-B":
    "Holding d'investissement diversifiée bâtie par Warren Buffett et Charlie Munger, Berkshire Hathaway regroupe des actifs réels de premier plan : assurance et réassurance (GEICO, General Re), transport ferroviaire (BNSF), énergie réglementée, industrie (Precision Castparts) et marques grand public (Duracell, See's Candies). Son gigantesque portefeuille d'actions cotées (Apple, American Express, Coca-Cola, Bank of America) et ses réserves massives en bons du Trésor US en font l'une des forteresses financières les plus solides au monde.",
  LLY:
    "Géant pharmaceutique américain de premier plan, Eli Lilly s'est imposé au sommet mondial grâce à ses traitements révolutionnaires contre le diabète et l'obésité (Mounjaro, Zepbound). Son pipeline solide en oncologie, immunologie et maladies neurodégénératives (Alzheimer) soutient une forte croissance des revenus et des marges de premier ordre.",
  WMT:
    "Premier distributeur mondial en chiffre d'affaires, Walmart s'appuie sur son immense réseau physique aux États-Unis et une logistique ultraperformante pour offrir les prix les plus bas. Le groupe accélère sa transformation digitale via le e-commerce, la publicité retail (Walmart Connect) et son club d'entrepôts Sam's Club, ce qui renforce sa résilience en toute conjoncture.",
  JPM:
    "Première banque américaine par les actifs, JPMorgan Chase excelle à la fois dans la banque de détail (Chase), la banque d'investissement, les marchés financiers et la gestion d'actifs. Dirigée par Jamie Dimon, elle est considérée comme la référence mondiale en matière de solidité du bilan, de rentabilité des fonds propres et de gestion des risques.",
  V:
    "Réseau mondial de paiements électroniques reliant consommateurs, commerçants et banques dans plus de 200 pays. Visa ne porte aucun risque de crédit : elle prélève une micro-commission à chaque transaction sur son infrastructure, offrant des marges opérationnelles dépassant 65 % et une protection naturelle contre l'inflation.",
  MA:
    "Numéro deux mondial des réseaux de paiement par carte derrière Visa, Mastercard bénéficie du même effet de réseau quasi duopolistique et de marges exceptionnelles. Elle accélère sa croissance dans les paiements transfrontaliers, la cybersécurité, l'open banking et les services de conseil aux institutions financières.",
  XOM:
    "Plus grande compagnie pétrolière et gazière intégrée américaine, ExxonMobil combine exploration-production (bassin Permien, Guyane), raffinage et chimie de spécialité. Sa discipline stricte en capital et ses coûts de production compétitifs lui permettent de générer d'importants flux de trésorerie et de maintenir un dividende en hausse depuis plus de 40 ans.",
  ORCL:
    "Référence historique des bases de données d'entreprise, Oracle connaît un second souffle grâce à Oracle Cloud Infrastructure (OCI), massivement adopté pour l'entraînement de l'IA. Ses logiciels ERP cloud (Fusion, NetSuite) garantissent des revenus récurrents très élevés et des coûts de changement dissuasifs pour ses grands clients.",
  COST:
    "Chaîne mondiale de clubs-entrepôts fonctionnant par abonnement annuel payant, Costco vend ses produits avec des marges volontairement très faibles et génère l'essentiel de son bénéfice grâce aux cotisations (taux de renouvellement supérieur à 90 %). Sa marque propre Kirkland Signature est un moteur majeur de fidélité et de croissance.",
  NFLX:
    "Leader mondial du streaming vidéo par abonnement avec près de 300 millions de foyers, Netflix combine un catalogue global original, une technologie de recommandation hors pair et un levier opérationnel croissant. Le lancement de l'offre avec publicité et le renforcement des événements en direct ouvrent de nouveaux relais de marge.",
  JNJ:
    "Acteur historique de la santé américaine recentré depuis la scission de Kenvue sur deux pôles à forte marge : la pharmacie innovante (oncologie, immunologie) et les technologies médicales (chirurgie, orthopédie, cardiologie). Son bilan noté AAA et plus de 60 ans de hausse continue du dividende en font une valeur défensive de référence.",
  HD:
    "Numéro un mondial de la distribution de bricolage et d'aménagement de la maison, Home Depot domine le marché américain auprès des particuliers et des professionnels du bâtiment. Sa taille critique, sa logistique dédiée aux pros et sa discipline financière lui assurent une rentabilité des capitaux investis remarquable sur le long terme.",
  PG:
    "Géant mondial des produits de grande consommation (Gillette, Pampers, Ariel, Oral-B, Febreze, Always), Procter & Gamble détient des marques leaders du quotidien dans plus de 180 pays. Son pouvoir de prix, ses budgets marketing massifs et sa constance en font une valeur défensive prisée pour la régularité de son dividende.",
  ABBV:
    "Laboratoire biopharmaceutique issu d'Abbott, AbbVie a réussi avec brio la transition post-Humira grâce au succès fulgurant de Skyrizi et Rinvoq en immunologie. Le groupe dispose également d'une présence majeure en esthétique médicale (Botox, Juvederm) et en oncologie, générant des flux de trésorerie très généreux.",
  BAC:
    "Deuxième banque américaine, Bank of America dispose d'une base de dépôts de détail colossale et à faible coût, complétée par la gestion de fortune (Merrill Lynch) et la banque d'investissement. Elle profite directement du dynamisme de l'économie américaine et d'un niveau de taux d'intérêt normalisé.",
  CRM:
    "Leader mondial des logiciels CRM (gestion de la relation client), Salesforce équipe les équipes commerciales, marketing et service client des plus grandes entreprises mondiales via son modèle SaaS par abonnement. Le groupe accélère sa monétisation de l'IA avec ses agents autonomes (Agentforce) tout en améliorant nettement ses marges.",
  CVX:
    "Deuxième major pétrolière américaine, Chevron se distingue par la qualité de ses actifs en amont (bassin Permien, Kazakhstan, Australie GNL) et une gestion très prudente de sa dette. L'acquisition stratégique de Hess renforce encore sa visibilité de production et son engagement envers le retour de cash aux actionnaires.",
  KO:
    "Symbole mondial des boissons sans alcool (Coca-Cola, Fanta, Sprite, Schweppes, Minute Maid, Fuze Tea, Costa Coffee), le groupe fonctionne selon un modèle « asset-light » : il vend les concentrés aux embouteilleurs partenaires. Ce positionnement lui confère de très hautes marges, un cash-flow stable et plus de 60 ans de dividendes croissants.",
  AMD:
    "Concepteur américain de processeurs et cartes graphiques, AMD a conquis d'importantes parts de marché face à Intel dans les serveurs cloud (EPYC) et les PC (Ryzen). Avec sa gamme d'accélérateurs IA Instinct MI, l'entreprise s'impose comme la principale alternative crédible à Nvidia dans les data centers.",
  MRK:
    "Grand groupe pharmaceutique américain (Merck & Co.), surtout connu pour Keytruda, l'un des médicaments anticancéreux les plus vendus au monde. Soutenu par son pôle vaccins (Gardasil) et sa division santé animale, Merck investit activement dans son pipeline pour préparer l'après-2028.",
  PEP:
    "Leader mondial des snacks salés (Lay's, Doritos, Cheetos) et acteur majeur des boissons (Pepsi, Gatorade, Tropicana, Lipton, 7UP). Contrairement à Coca-Cola, la moitié de son activité repose sur l'alimentaire salé, ce qui lui procure une excellente diversification géographique et un fort pouvoir de fixation des prix.",
  TMO:
    "Numéro un mondial des équipements, réactifs et services pour les laboratoires scientifiques et biopharmaceutiques. Thermo Fisher agit comme le fournisseur indispensable (« pioches et pelles ») de la recherche médicale, des essais cliniques et du contrôle qualité industriel, assurant des revenus largement récurrents.",
  ADBE:
    "Référence mondiale des logiciels de création numérique (Photoshop, Illustrator, Premiere Pro, Lightroom) et de la gestion documentaire (Acrobat PDF). Son passage complet à l'abonnement cloud génère des marges exceptionnelles, tandis que son IA générative Firefly s'intègre directement aux workflows des professionnels.",
  ACN:
    "Leader mondial du conseil en stratégie, technologie et transformation numérique. Accenture accompagne les grandes entreprises et gouvernements dans la migration cloud, la cybersécurité et le déploiement concret de l'IA générative, avec une visibilité élevée grâce à ses contrats pluriannuels.",
  LIN:
    "Premier fournisseur mondial de gaz industriels (oxygène, azote, hydrogène, hélium) pour la santé, l'électronique, la chimie et l'énergie. Ses contrats à long terme indexés sur l'énergie et la proximité physique de ses usines créent de puissants monopoles locaux et une croissance très régulière.",
  CSCO:
    "Pionnier des équipements réseau d'entreprise (routeurs, switches, Wi-Fi), Cisco pivote activement vers les logiciels, la cybersécurité et l'observabilité depuis le rachat majeur de Splunk. L'entreprise associe valorisation modérée, bilan solide et dividende attrayant.",
  MCD:
    "Enseigne de restauration rapide la plus connue de la planète, McDonald's repose sur un modèle immobilier et de franchise très rentable : plus de 90 % des restaurants sont exploités par des franchisés qui versent loyers et redevances. Sa marque, sa numérisation (bornes, appli) et sa régularité traversent les cycles économiques.",
  ABT:
    "Groupe diversifié de technologies médicales et de diagnostic, Abbott Laboratories excelle notamment dans le suivi continu du glucose (FreeStyle Libre), la cardiologie et la nutrition médicale. Sa forte culture d'innovation et son positionnement équilibré soutiennent une croissance durable.",
  QCOM:
    "Leader mondial des puces mobiles et détenteur de brevets clés dans la 5G, Qualcomm perçoit des redevances sur la quasi-totalité des smartphones vendus. Le groupe diversifie rapidement ses revenus vers l'automobile connectée, les PC sous architecture ARM et l'IA embarquée (« edge AI »).",
  INTU:
    "Éditeur logiciel américain incontournable dans la comptabilité des PME (QuickBooks), la fiscalité des particuliers (TurboTax), le marketing (Mailchimp) et la finance personnelle (Credit Karma). Ses outils critiques et par abonnement créent une fidélité client remarquable.",
  WFC:
    "L'une des quatre grandes banques américaines, Wells Fargo est historiquement très ancrée dans le crédit immobilier, les dépôts de détail et les services aux entreprises aux États-Unis. Son programme de réduction des coûts et la levée progressive de ses contraintes réglementaires améliorent sa rentabilité.",
  GE:
    "Désormais recentré sur l'aéronautique sous le nom GE Aerospace, le groupe conçoit et entretient la majorité des réacteurs d'avions commerciaux et militaires dans le monde (coentreprise CFM avec Safran). Son activité de maintenance après-vente à très haute marge offre une visibilité exceptionnelle.",
  IBM:
    "Géant historique de l'informatique transformé autour du cloud hybride (Red Hat), des logiciels d'infrastructure et du conseil en IA d'entreprise (watsonx). IBM séduit par son positionnement auprès des grands comptes réglementés, la génération de cash-flow et son dividende solide.",
  TXN:
    "Leader mondial des semi-conducteurs analogiques et embarqués, utilisés partout dans l'automobile, l'industrie et les appareils du quotidien. Texas Instruments investit massivement dans ses propres usines américaines 300 mm pour abaisser durablement ses coûts et maximiser le free cash-flow par action.",
  AMGN:
    "Pionnier des biotechnologies américaines, Amgen commercialise des traitements majeurs en oncologie, maladies cardiovasculaires, inflammation et os. L'intégration d'Horizon Therapeutics et son développement dans le domaine des maladies métaboliques élargissent ses perspectives de croissance.",
  CAT:
    "Numéro un mondial des engins de chantier, d'exploitation minière et de moteurs industriels, Caterpillar est considéré comme un baromètre clé de l'économie mondiale. Le groupe bénéficie des grands plans d'infrastructures, de la transition minière et de la hausse des services connectés.",
  NOW:
    "Plateforme SaaS leader dans l'automatisation des flux de travail en entreprise (IT, ressources humaines, service client). ServiceNow affiche l'une des meilleures combinaisons de croissance rapide, de taux de rétention (près de 98 %) et de rentabilité parmi les éditeurs logiciels mondiaux.",
  PM:
    "Leader international du tabac hors États-Unis, Philip Morris International mène une transformation remarquable vers les produits sans combustion (IQOS, sachets de nicotine ZYN), qui représentent déjà une part croissante de ses revenus et soutiennent de très fortes marges et un dividende généreux.",
  SPGI:
    "Acteur central de la finance mondiale, S&P Global détient les agences de notation S&P Ratings, les indices de référence (S&P 500, Dow Jones), ainsi que des données financières essentielles (Capital IQ, Platts). Son positionnement quasi oligopolistique lui confère une rentabilité exceptionnelle.",
  BKNG:
    "Première plateforme mondiale de réservation de voyages en ligne (Booking.com, Priceline, Agoda, Kayak). Son modèle à faibles actifs, son empreinte mondiale dans l'hôtellerie et ses puissants effets de réseau génèrent des marges opérationnelles très élevées et des rachats d'actions réguliers.",
  ISRG:
    "Leader mondial incontesté de la chirurgie robotique mini-invasive grâce à son système da Vinci présent dans les plus grands hôpitaux. Plus de 80 % de ses revenus proviennent désormais des instruments consommables et de la maintenance récurrente liés à chaque opération.",
  RTX:
    "Géant américain de l'aérospatiale et de la défense regroupant Pratt & Whitney (moteurs d'avions), Collins Aerospace (avionique) et Raytheon (systèmes de défense et missiles). Son carnet de commandes record assure de nombreuses années de chiffre d'affaires sécurisé.",

  // ==================== TOP 20 MSCI WORLD (HORS US) ====================
  ASML:
    "Fleuron néerlandais disposant d'un monopole mondial absolu sur les machines de lithographie extrême ultraviolet (EUV) indispensables pour graver les puces les plus avancées. Sans ASML, ni Nvidia, ni Apple, ni TSMC ne pourraient produire leurs processeurs de dernière génération.",
  NVO:
    "Laboratoire pharmaceutique danois devenu le champion européen de la santé grâce à ses traitements contre le diabète et l'obésité (Ozempic, Wegovy). Sa position de leader sur ce marché en explosion lui assure une croissance et des marges exceptionnelles.",
  "MC.PA":
    "Numéro un mondial du luxe (Louis Vuitton, Dior, Tiffany, Sephora, Moët & Chandon, Hennessy, Bulgari). Dirigé par la famille Arnault, LVMH incarne l'excellence artisanale et la désirabilité mondiale, avec un pouvoir de fixation des prix remarquable sur le long terme.",
  SAP:
    "Premier éditeur logiciel européen et leader mondial des ERP (progiciels de gestion intégrés) pour les grandes entreprises. SAP accélère sa migration vers le cloud (S/4HANA), rendant ses revenus encore plus prévisibles et à forte marge.",
  NSRGY:
    "Premier groupe agroalimentaire mondial basé en Suisse (Nespresso, Nescafé, KitKat, Purina, San Pellegrino, Maggi). Sa présence dans presque tous les foyers de la planète et son portefeuille diversifié en font une valeur refuge historique du MSCI World.",
  TM:
    "Premier constructeur automobile mondial, Toyota s'est distingué par sa maîtrise industrielle légendaire et son avance dans la motorisation hybride, qui connaît un fort regain de demande face au ralentissement du tout-électrique. Son bilan est d'une solidité exemplaire.",
  AZN:
    "Géant pharmaceutique anglo-suédois particulièrement reconnu en oncologie, maladies cardiovasculaires et maladies rares. Son pipeline clinique est l'un des plus riches et productifs d'Europe, soutenant une croissance supérieure à celle de ses pairs.",
  NVS:
    "Laboratoire suisse pure-play de médicaments innovants (oncologie, immunologie, neurosciences, radiothérapie). Recentré sur les thérapies à forte valeur ajoutée après la scission de Sandoz, Novartis conjugue forte rentabilité et dividende fiable.",
  RHHBY:
    "Pionnier suisse des biotechnologies et numéro un mondial du diagnostic médical. Roche occupe une place incontournable dans le traitement des cancers et la recherche biomédicale, avec une forte récurrence des revenus dans sa division diagnostics.",
  SHEL:
    "Major énergétique anglo-néerlandaise et leader mondial du gaz naturel liquéfié (GNL). Shell génère des flux de trésorerie massifs qu'elle redistribue généreusement via dividendes et rachats d'actions tout en investissant de façon sélective dans la transition énergétique.",
  HSBC:
    "Première banque européenne par la taille, fortement exposée à l'Asie (Hong Kong, Chine, Inde) et au financement du commerce international. Sa position unique de pont entre l'Occident et l'Asie soutient sa rentabilité et son rendement élevé en dividende.",
  "SIE.DE":
    "Conglomérat technologique allemand recentré sur l'automatisation industrielle, les infrastructures intelligentes, la mobilité ferroviaire et la santé (Siemens Healthineers). Un pilier majeur de l'industrie 4.0 et de l'électrification européenne.",
  TTE:
    "Major énergétique française parmi les plus équilibrées au monde : pétrole et gaz à bas coûts, leadership mondial dans le GNL et investissements soutenus dans l'électricité renouvelable et les réseaux. Réputée pour la régularité de son dividende et sa discipline financière.",
  SONY:
    "Groupe japonais diversifié leader mondial des jeux vidéo (PlayStation), des capteurs d'images pour smartphones, de la musique (Sony Music), du cinéma et de l'anime (Crunchyroll). Un empire unique à la croisée du divertissement mondial et de la technologie.",
  UL:
    "Géant anglo-néerlandais des biens de consommation courante (Dove, Axe, Magnum, Knorr, Ben & Jerry's, Domestos) très fortement implanté dans les marchés émergents. Sa marque et sa présence mondiale garantissent une excellente stabilité de chiffre d'affaires.",
  SNY:
    "Premier laboratoire pharmaceutique français, porté par le succès mondial de Dupixent (immunologie) et sa division vaccins de premier plan. Sanofi investit fortement dans son pipeline R&D pour élargir ses moteurs de croissance dans la décennie à venir.",
  "SU.PA":
    "Leader français mondial de la gestion de l'énergie et de l'automatisation industrielle. Schneider Electric est un grand bénéficiaire structurel de l'électrification, de l'efficacité énergétique des bâtiments et de la construction des data centers pour l'IA.",
  "OR.PA":
    "Numéro un mondial des cosmétiques (L'Oréal Paris, Lancôme, La Roche-Posay, CeraVe, Garnier, Yves Saint Laurent Beauté). Sa maîtrise de la recherche, du marketing digital et de toutes les gammes de prix lui offre une croissance structurelle exceptionnelle.",
  "AIR.PA":
    "Leader mondial de l'aéronautique civile (familles A320neo, A350) et acteur clé de la défense et du spatial en Europe. Son carnet de commandes représentant près de dix ans de production offre une visibilité industrielle rare.",
  "ALV.DE":
    "L'un des plus grands assureurs et gestionnaires d'actifs mondiaux (PIMCO, Allianz Global Investors). Basé en Allemagne, Allianz allie solidité financière remarquable, diversification mondiale et rendement du dividende attractif.",

  // ==================== TOP 20 ÉMERGENTS ====================
  TSM:
    "Premier fondeur mondial de semi-conducteurs basé à Taïwan, TSMC fabrique la grande majorité des puces les plus avancées de la planète pour Apple, Nvidia, AMD et Qualcomm. Son avance technologique et ses rendements de production en font le maillon irremplaçable de l'industrie tech.",
  TCEHY:
    "Géant chinois du numérique propriétaire de WeChat (super-application utilisée par plus d'un milliard de personnes) et leader mondial du jeu vidéo. Tencent tire aussi d'importants revenus de la publicité, de la fintech et du cloud.",
  "005930.KS":
    "Mastodonte sud-coréen leader mondial des puces mémoire (DRAM, NAND), des smartphones Galaxy et des écrans OLED. Samsung Electronics joue un rôle central dans la chaîne de valeur mondiale des semi-conducteurs et de l'électronique grand public.",
  BABA:
    "Pionnier du e-commerce chinois (Taobao, Tmall) et leader du cloud computing en Chine. Alibaba reste une machine à cash très diversifiée avec une valorisation historiquement basse par rapport à ses actifs stratégiques.",
  HDB:
    "Plus grande banque privée d'Inde, HDFC Bank est l'un des meilleurs proxies pour profiter de la montée en puissance de la classe moyenne indienne, de la bancarisation rapide et de la croissance économique soutenue du pays.",
  MPNGY:
    "Super-application chinoise leader de la livraison de repas, des services locaux et des réservations d'hôtels. Meituan s'appuie sur un réseau logistique dense et une très forte récurrence d'usage dans les grandes métropoles chinoises.",
  PDD:
    "Groupe chinois de e-commerce à très forte croissance, propriétaire de Pinduoduo en Chine et de Temu à l'international. Son modèle d'achats groupés à bas prix et son marketing agressif bousculent la distribution mondiale.",
  IBN:
    "Deuxième grande banque privée d'Inde, ICICI Bank affiche une croissance rapide des crédits, une excellente qualité d'actifs et une forte avance digitale qui lui permettent de gagner régulièrement des parts de marché.",
  INFY:
    "L'un des champions indiens mondiaux des services informatiques, du conseil et de l'externalisation technologique. Infosys accompagne de nombreuses multinationales occidentales dans la transformation cloud et l'IA.",
  JD:
    "Acteur majeur du e-commerce en Chine se distinguant par son modèle de vente directe et son réseau logistique propriétaire ultrarapide, gage de qualité et d'authenticité des produits livrés.",
  BYDDY:
    "Premier constructeur mondial de véhicules électriques et hybrides rechargeables en volume, BYD produit lui-même ses batteries (Blade Battery) et ses semi-conducteurs. Son intégration verticale lui donne un avantage coût redoutable à l'international.",
  XIACY:
    "Géant chinois de l'électronique grand public (smartphones, objets connectés, électroménager) qui a réussi une entrée remarquée sur le marché des véhicules électriques avec sa berline SU7.",
  VALE:
    "Mastodonte minier brésilien, l'un des premiers producteurs mondiaux de minerai de fer et de nickel (métaux clés pour l'acier et les batteries de véhicules électriques). Offre une exposition directe au cycle des matières premières.",
  PBR:
    "Compagnie pétrolière nationale du Brésil exploitant d'immenses gisements offshore en eaux profondes (« pré-sal ») à faibles coûts d'extraction. Connue pour ses rendements de dividende historiquement très élevés.",
  NU:
    "Plus grande banque digitale d'Amérique latine (Nubank), comptant plus de 100 millions de clients au Brésil, au Mexique et en Colombie. Sa plateforme 100 % mobile à très bas coût révolutionne l'accès aux services financiers dans la région.",
  ITUB:
    "Première banque privée d'Amérique latine, Itaú Unibanco se distingue par sa rentabilité élevée, sa rigueur de gestion et son rôle central dans le financement de l'économie brésilienne.",
  BIDU:
    "Souvent surnommé le « Google chinois », Baidu domine la recherche en ligne en Chine et investit lourdement dans l'intelligence artificielle (Ernie) ainsi que dans la conduite autonome (robotaxis Apollo Go).",
  NIO:
    "Constructeur chinois de véhicules électriques haut de gamme reconnu pour ses services premium et son réseau innovant de stations d'échange automatique de batteries (Battery Swap).",
  CPNG:
    "Parfois qualifié d'« Amazon sud-coréen », Coupang domine le e-commerce en Corée du Sud grâce à une logistique interne ultrarapide (livraison avant l'aube Rocket Delivery) et une fidélité client très forte.",
  MELI:
    "Champion absolu du e-commerce et de la fintech en Amérique latine (Mercado Pago), MercadoLibre profite de la numérisation rapide du commerce et des paiements dans des marchés majeurs comme le Brésil, le Mexique et l'Argentine.",
};

