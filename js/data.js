/* Catalogue éditorial : les scénarios futurs sont explicitement fictifs. */
(function (root) {
  const rooms = [
    {
      id: 'health',
      name: 'Le vivant',
      desc: 'Médecine, génétique et santé pour tous.',
      symbol: '✚',
      color: '#376b65',
    },
    {
      id: 'earth',
      name: 'La planète',
      desc: 'Préserver les écosystèmes et les ressources.',
      symbol: '◎',
      color: '#526d39',
    },
    {
      id: 'space',
      name: 'Au-delà du ciel',
      desc: 'Comprendre la matière et explorer le cosmos.',
      symbol: '✧',
      color: '#414e78',
    },
    {
      id: 'ai',
      name: 'Les intelligences',
      desc: 'Des outils numériques au service du vivant.',
      symbol: '⌘',
      color: '#5c5276',
    },
    {
      id: 'energy',
      name: 'L’énergie',
      desc: 'Inventer des systèmes énergétiques durables.',
      symbol: 'ϟ',
      color: '#80613a',
    },
    {
      id: 'society',
      name: 'Faire société',
      desc: 'Coopération, inclusion et transmission.',
      symbol: '◇',
      color: '#735448',
    },
  ];
  const exhibits = [
    {
      id: 'ips',
      year: 2006,
      room: 'health',
      era: 'real',
      title: 'Reprogrammer les cellules',
      summary: 'Des cellules spécialisées retrouvent un état pluripotent.',
      detail:
        'En 2006, Shinya Yamanaka et son équipe montrent que des cellules de souris différenciées peuvent être reprogrammées vers un état pluripotent. Les cellules iPS humaines suivent en 2007. La découverte ouvre de nouvelles voies pour étudier les maladies.',
      impact:
        'Les cellules reprogrammées permettent de créer des modèles biologiques et de développer des pistes thérapeutiques, qui doivent être évaluées rigoureusement.',
      action: 'Découvrir la biologie cellulaire et les limites des applications médicales.',
      source: 'https://www.nobelprize.org/prizes/medicine/2012/advanced-information/',
      sourceName: 'Fondation Nobel',
    },
    {
      id: 'higgs',
      year: 2012,
      room: 'space',
      era: 'real',
      title: 'Le boson de Higgs',
      summary: 'Une particule longtemps recherchée devient observable.',
      detail:
        'Le 4 juillet 2012, les collaborations ATLAS et CMS du CERN annoncent une nouvelle particule compatible avec le boson de Higgs. Cette découverte confirme un élément essentiel du modèle standard de la physique des particules.',
      impact:
        'Des décennies de collaboration internationale ont rendu possible une mesure d’une précision exceptionnelle.',
      action:
        'Découvrir les sciences expérimentales et apprendre à confronter une hypothèse aux observations.',
      source: 'https://home.cern/science/physics/higgs-boson',
      sourceName: 'CERN',
    },
    {
      id: 'paris',
      year: 2015,
      room: 'society',
      era: 'real',
      title: 'L’accord de Paris',
      summary: 'Le monde se dote d’un cadre commun pour lutter contre le changement climatique.',
      detail:
        'Adopté le 12 décembre 2015 lors de la COP21, cet accord international vise à maintenir le réchauffement bien en dessous de 2 °C et à poursuivre les efforts pour le limiter à 1,5 °C. Sa mise en œuvre reste un défi.',
      impact:
        'Il illustre la possibilité de coordonner des engagements internationaux face à un risque partagé.',
      action: 'Participer aux décisions locales et comprendre les effets des politiques climatiques.',
      source: 'https://unfccc.int/process-and-meetings/the-paris-agreement',
      sourceName: 'Convention-cadre des Nations unies sur les changements climatiques',
    },
    {
      id: 'waves',
      year: 2016,
      room: 'space',
      era: 'real',
      title: 'Écouter les ondes gravitationnelles',
      summary: 'Un nouveau moyen d’observer les phénomènes cosmiques.',
      detail:
        'Le 11 février 2016, LIGO et Virgo annoncent la première observation directe d’ondes gravitationnelles, enregistrées en septembre 2015 lors de la fusion de deux trous noirs.',
      impact:
        'Cette mesure ouvre une nouvelle forme d’astronomie, complémentaire des observations lumineuses.',
      action: 'Explorer la physique des ondes et la coopération entre laboratoires.',
      source: 'https://ligo.org/detections/gw150914/',
      sourceName: 'Collaboration scientifique LIGO',
    },
    {
      id: 'crispr',
      year: 2020,
      room: 'health',
      era: 'real',
      title: 'Les ciseaux génétiques',
      summary: 'CRISPR-Cas9 ouvre de nouvelles voies pour la recherche biologique.',
      detail:
        'Le prix Nobel de chimie 2020 récompense Emmanuelle Charpentier et Jennifer Doudna pour une méthode d’édition du génome développée à partir de CRISPR-Cas9. Elle permet de modifier l’ADN de manière ciblée.',
      impact:
        'La méthode transforme la recherche biomédicale, tout en soulevant des questions éthiques et de sécurité.',
      action: 'S’intéresser à la bioéthique et à l’accès équitable aux traitements.',
      source: 'https://www.nobelprize.org/nobel-prize-lessons-chemistry-2020/',
      sourceName: 'Fondation Nobel',
    },
    {
      id: 'malaria',
      year: 2021,
      room: 'health',
      era: 'real',
      title: 'Un vaccin contre le paludisme',
      summary: 'Une nouvelle protection pour les enfants exposés à la maladie.',
      detail:
        'En octobre 2021, l’OMS recommande le vaccin RTS,S contre le paludisme pour les enfants vivant dans certaines zones de transmission. Cette avancée complète les moustiquaires et les autres moyens de prévention.',
      impact:
        'La recherche, les essais et les programmes de santé publique peuvent sauver des vies ensemble.',
      action: 'Soutenir la prévention et l’accès à une information médicale fiable.',
      source:
        'https://www.who.int/news/item/06-10-2021-who-recommends-groundbreaking-malaria-vaccine-for-children-at-risk',
      sourceName: 'Organisation mondiale de la santé',
    },
    {
      id: 'webb',
      year: 2022,
      room: 'space',
      era: 'real',
      title: 'Les premières images de Webb',
      summary: 'Une nouvelle fenêtre infrarouge sur les origines de l’univers.',
      detail:
        'En juillet 2022, les premières images scientifiques du télescope James Webb sont rendues publiques. Le télescope, construit avec la NASA, l’ESA et l’Agence spatiale canadienne, observe notamment les galaxies lointaines et les régions de formation stellaire.',
      impact:
        'Un instrument partagé permet à de nombreuses équipes de poser de nouvelles questions sur l’univers.',
      action: 'Explorer les données astronomiques publiques et pratiquer les sciences participatives.',
      source: 'https://science.nasa.gov/mission/webb/webbs-first-images/',
      sourceName: 'NASA',
    },
    {
      id: 'fusion',
      year: 2022,
      room: 'energy',
      era: 'real',
      title: 'L’ignition par fusion',
      summary: 'Une expérience franchit un seuil scientifique historique.',
      detail:
        'Le 5 décembre 2022, le National Ignition Facility obtient davantage d’énergie de fusion que d’énergie laser livrée à la cible. Cela ne signifie pas que l’installation complète produit un surplus électrique : de nombreux obstacles techniques subsistent.',
      impact: 'Ce résultat ouvre une piste de recherche supplémentaire pour l’énergie de fusion.',
      action:
        'Apprendre à distinguer rendement expérimental, rendement global et faisabilité industrielle.',
      source: 'https://www.llnl.gov/news/ignition',
      sourceName: 'Lawrence Livermore National Laboratory',
    },
    {
      id: 'alphafold',
      year: 2024,
      room: 'ai',
      era: 'real',
      title: 'Prédire la forme des protéines',
      summary: 'La modélisation informatique accélère l’étude des structures du vivant.',
      detail:
        'En 2024, une partie du Nobel de chimie récompense Demis Hassabis et John Jumper pour la prédiction de structures protéiques. AlphaFold contribue à rendre de nombreuses hypothèses structurales accessibles aux chercheurs.',
      impact:
        'Les prédictions aident à orienter les expériences, mais ne remplacent pas leur validation.',
      action: 'Développer des outils numériques reproductibles et vérifier leurs limites.',
      source: 'https://www.ebi.ac.uk/about/news/alphafold-wins-nobel-prize-chemistry-2024/',
      sourceName: 'EMBL-EBI',
    },
    {
      id: 'malaria-impact',
      year: 2026,
      room: 'health',
      era: 'real',
      title: 'Des vies sauvées par la vaccination',
      summary: 'Une évaluation confirme les bénéfices du vaccin contre le paludisme.',
      detail:
        'Le 8 mai 2026, l’OMS présente les résultats d’une évaluation du vaccin RTS,S au Ghana, au Kenya et au Malawi. Sur quatre ans, environ un décès sur huit parmi les enfants éligibles à la vaccination aurait été évité.',
      impact:
        'Le déploiement de la vaccination, associé aux autres moyens de prévention, montre comment une découverte peut devenir un bénéfice concret pour les populations.',
      action:
        'Soutenir les programmes de prévention et apprendre à interpréter les résultats des études de santé publique.',
      source:
        'https://www.who.int/news/item/08-05-2026-new-evidence-confirms-malaria-vaccine-saves-child-lives-and-will-have-high-impact-in-wider-rollout',
      sourceName: 'Organisation mondiale de la santé',
    },
    {
      id: 'oceans',
      year: 2028,
      room: 'earth',
      era: 'future',
      title: 'Les sentinelles des océans',
      summary: 'Des capteurs ouverts rendent les changements marins visibles.',
      detail:
        'Dans cette archive imaginaire, des associations littorales, scientifiques et pêcheurs partagent des mesures de température, d’oxygène et de biodiversité. Leurs données servent à ajuster des zones de protection.',
      impact: 'Une meilleure connaissance des milieux marins facilite la coopération locale.',
      action: 'Contribuer à des relevés citoyens et documenter les mesures avec leurs incertitudes.',
    },
    {
      id: 'microgrid',
      year: 2031,
      room: 'energy',
      era: 'future',
      title: 'Les quartiers autonomes',
      summary: 'Des micro-réseaux solidaires rendent l’électricité plus résiliente.',
      detail:
        'Dans ce scénario, des quartiers combinent production renouvelable, stockage et réduction de la demande. Les habitants définissent des priorités transparentes pour les services essentiels lors des pannes.',
      impact:
        'Les hôpitaux et logements vulnérables bénéficient d’une meilleure continuité de service.',
      action:
        'Mesurer les consommations, améliorer l’isolation et explorer les communautés énergétiques.',
    },
    {
      id: 'organs',
      year: 2034,
      room: 'health',
      era: 'future',
      title: 'Les tissus de réparation',
      summary: 'Des laboratoires développent des greffons personnalisés.',
      detail:
        'Cette fiction imagine une coopération internationale autour de tissus biologiques cultivés en laboratoire pour réparer certaines lésions. Les essais, la sécurité et le consentement restent au cœur du système.',
      impact: 'Des greffons mieux adaptés pourraient améliorer la qualité de vie de certains patients.',
      action: 'Encourager la recherche en médecine régénérative et le débat sur son accessibilité.',
    },
    {
      id: 'lingua',
      year: 2037,
      room: 'ai',
      era: 'future',
      title: 'La passerelle des langues',
      summary: 'Un outil public de traduction facilite le dialogue entre les communautés.',
      detail:
        'Dans cette fiction, des linguistes, des associations et des équipes de recherche construisent un outil de traduction accessible, utilisable hors ligne et capable de restituer des langues peu représentées. Les communautés valident les corpus et conservent le contrôle de leurs données.',
      impact:
        'Des services publics, des formations et des échanges scientifiques pourraient devenir plus accessibles, sans effacer la diversité linguistique.',
      action:
        'Contribuer à des ressources linguistiques ouvertes avec le consentement des participants, et vérifier les traductions importantes.',
    },
    {
      id: 'cities',
      year: 2040,
      room: 'earth',
      era: 'future',
      title: 'Les villes éponges',
      summary: 'Des rues et des jardins conçus pour retenir les pluies.',
      detail:
        'Dans ce futur imaginé, des communes transforment leurs sols imperméables en espaces végétalisés, bassins et surfaces drainantes. Des collectifs entretiennent ces lieux et en mesurent les résultats.',
      impact: 'Une ville plus fraîche et mieux adaptée aux pluies intenses devient envisageable.',
      action: 'Repérer les surfaces imperméables près de chez soi et proposer des solutions locales.',
    },
    {
      id: 'moon',
      year: 2043,
      room: 'space',
      era: 'future',
      title: 'Un observatoire sur la Lune',
      summary: 'Une nouvelle station scientifique internationale regarde le cosmos.',
      detail:
        'Dans ce récit, une équipe multinationale installe un radiotélescope sur la face cachée lunaire. Les données sont partagées librement et les impacts des missions sont évalués.',
      impact:
        'L’observation radio dans un environnement protégé de nombreuses interférences terrestres ouvrirait de nouvelles recherches.',
      action: 'Étudier les ondes radio et les principes de coopération scientifique.',
    },
    {
      id: 'library',
      year: 2046,
      room: 'society',
      era: 'future',
      title: 'La bibliothèque sans frontières',
      summary: 'Des savoirs accessibles, traduits et adaptés à chacun.',
      detail:
        'Cette archive inventée décrit un réseau de bibliothèques publiques qui offre des ressources hors ligne, des traductions vérifiées et des formats adaptés aux différents handicaps. Les communautés participent à la sélection des contenus.',
      impact: 'L’accès aux connaissances ne dépendrait plus autant de la connexion ou de la langue.',
      action:
        'Créer des ressources accessibles, partager des connaissances et vérifier les informations avant de les diffuser.',
    },
  ];
  const quiz = [
    {
      q: 'Quel instrument a publié ses premières images scientifiques en 2022 ?',
      options: ['Le télescope James Webb', 'Un observatoire lunaire de 2043', 'Le microscope CRISPR'],
      answer: 0,
      why: 'James Webb a diffusé ses premières images scientifiques en juillet 2022.',
    },
    {
      q: 'L’ignition de fusion de 2022 signifie-t-elle que toute la centrale produit déjà un surplus électrique ?',
      options: [
        'Oui, sans difficulté',
        'Non, le résultat concerne l’énergie délivrée à la cible',
        'Oui, uniquement la nuit',
      ],
      answer: 1,
      why: 'Le bilan énergétique de toute l’installation est différent de celui de la cible.',
    },
    {
      q: 'Quel domaine est concerné par CRISPR-Cas9 ?',
      options: ['La radioastronomie', 'La météorologie', 'L’édition du génome'],
      answer: 2,
      why: 'CRISPR-Cas9 permet de modifier l’ADN de façon ciblée.',
    },
    {
      q: 'Dans ce musée, les sentinelles des océans de 2028 sont…',
      options: [
        'Une projection fictive',
        'Une découverte historique vérifiée',
        'Une certitude scientifique',
      ],
      answer: 0,
      why: 'Les dates postérieures à 2026 sont des scénarios imaginaires, non des faits établis.',
    },
    {
      q: 'Quel est le but de la passerelle des langues imaginée pour 2037 ?',
      options: [
        'Remplacer toutes les langues par une seule',
        'Faciliter les échanges en respectant la diversité linguistique',
        'Supprimer la validation humaine',
      ],
      answer: 1,
      why: 'Cette projection imagine une traduction accessible, validée par les communautés et respectueuse de leurs données.',
    },
    {
      q: 'Qu’est-ce qui aide à rendre une innovation utile au plus grand nombre ?',
      options: [
        'La garder secrète dans tous les cas',
        'Éviter de vérifier ses résultats',
        'La coopération, l’accessibilité et la validation',
      ],
      answer: 2,
      why: 'Une réussite durable dépend aussi de la façon dont les connaissances et leurs bénéfices sont partagés.',
    },
  ];
  root.MemoriaData = { rooms, exhibits, quiz };
  if (typeof module !== 'undefined') module.exports = root.MemoriaData;
})(typeof window !== 'undefined' ? window : globalThis);
