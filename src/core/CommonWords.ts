/**
 * CommonWords — everyday English, for the plain-words guard (see PlainWords.ts).
 *
 * About 2,150 common words, written for Glow by hand (not copied from a published list) and checked against
 * public word-frequency data to catch gaps. It is NOT the "top N by frequency" list of a web corpus: web and
 * business jargon (website, download, corporation) is left out on purpose, and so are medical and legal terms
 * (medication, prescription, symptom, diagnosis, liability, tenant). Plain body, feeling and household words are in.
 *
 * Words of 5 letters or fewer are always allowed by the guard, so this list matters most for longer words.
 * Base forms: PlainWords also accepts the usual endings (s, es, ed, ing, ly, er, est, y), so "swelling" is OK
 * because "swell" is here. Lowercase letters only. Add a word here when a plain definition is wrongly rejected.
 */

const RAW = `
ability able about above absent accept access accident account across act action active activity
actual actually add adding addition address adult advance advantage adventure advice afford afraid
african after afternoon again against age agency ago agree agreement ahead air airport alarm alcohol
alive all allow almost alone along already also although always amazing among amount ancient and
anger angle angry animal annual another answer any anyone anything anyway anywhere apart appear
apple approach april arm army around arrange arrive art article artist ask asleep assist ate attack
attempt attend attention august aunt author autumn available average avoid awake aware away babies
baby back backache background backward bacon bad bag bake balance ball banana band bandage bank bar
barely base basic basket bath battery battle bay beach bean bear bearing beat beautiful beauty
became because become bed bedroom bee beef beer before began begin behave behavior behind being
belief believe bell belong belt bend benefit beside best bet better between beyond bicycle bigger
bike bill billion bind bird birthday bit bite bitter black blade blame blank blanket bleed blind
block blood blow blue board boat body boil bomb bone book boot born boss both bother bottle bottom
bought bowl box boy brain brake brave bread break breakfast breaking breath breathe brick bridge
brief bright bring broad broken brother brought brown bruise brush bubble budget buffer build
building burn burning burst bury bus business busy but butter button buy buying cabin cabinet cake
call called calling calm came camera camp campaign can cancel candle candy cap capital captain car
carbon card care career careful carry cartoon case cash cast castle casual cat catch caught cause
causing caution ceiling cell cent center central century certain chain chair chalk challenge chance
change channel chapter charge charm chase cheap check cheek cheese chemical chest chew chicken chief
child children chin chip chocolate choice choose church circle citizen class classic classroom clay
clean clear clerk clever click client climb clock close closer cloth clothes clothing cloud club
coach coal coast coat code coffee coin cold collect college color colour combine come comfort
comfortable coming command comment common community company compare complete concern confirm connect
consider contact contain container content continue control convert cook cooking cool copy cord corn
corner correct cost cottage cough couldn count country county couple courage course court cousin
cover cow crack craft cramp crash crazy cream create credit crew crime crop cross crowd crown cruel
cry culture cup cure curl current curve custom cut cycle dad daily damage dance danger dangerous
dark darkness data date daughter dawn day dead deaf deal dealer dear death debate debt decade
december decide decision deck declare decrease deep deeply deer defend degree delay deliver demand
depend describe desert design desire desk despite detail develop device dial diet difference
different difficult dig dim dinner direct direction directly dirt dirty disappear discover discuss
dish dishes distance distant dive divide dizzy dock doctor dog doing doll dollar domestic done door
dose dot double doubt down downtown dozen draw drawer dream dress drew drift drill drink drip drive
driver drop drove drug drum dry duck due dull during dust duty each eager ear earache earlier early
earn earth ease easier easily east eastern easy eat eating edge education effect effort egg eight
either elbow elderly elect electric elephant eleven else emergency empty enable encourage end ending
enemy energy engine enjoy enough ensure enter entire entrance environment equal error escape
especially even evening event ever every everybody everyone everything evidence evil exact exactly
exam examine example excellent except excited exciting excuse exercise exist expect expensive
experience explain explore express extended extra extreme fabric face fact factory fade fail failure
fair fairly faith fall false fame familiar family famous fan far farm farmer fashion fast faster fat
father fault favorite fear february feed feel feeling fell fellow felt female fence festival fever
few fewer field fifteen fifty fight figure fill film final finally finance find finding fine finger
finish fire fireplace firm first fish fishing fit fitting five fix flag flame flash flat flavor flew
flight float flood floor flour flow flower fly flying fog fold folk follow food fool foolish foot
football force foreign forest forever forget forgive forgot fork form formal former fort forty
forward found fourth fox frame free freedom freeze french frequent fresh friday friend friendly
frighten frog from front frost frozen fruit fuel full fully fun funny fur furniture further future
gain gallon game gap garage garden gas gate gather gave gear general gentle gentleman german getting
giant gift girl give giving glad glass global glove glow glue goal goat going gold golden gone good
government grab grade grain grand grandfather grandmother grass grave gray great green greet grew
grey grid grin grip grocery ground group grow growth guard guess guest guide gummy gun gym habit
hair half hall hammer hand handle handsome hang happen happy hard hardly harm hat hate have having
hawk head headache heal health healthy hear heart heat heavy heel height held helicopter hell hello
help helpful helping hen herb here hero herself hidden hide high higher highest highway hill himself
hint hip hire history hit hobby hold hole holiday hollow home honest honey honor hook hope horn
horse hospital host hot hotel hour house housework however hug huge hum human hundred hunger hungry
hunt hurry hurt husband ice idea ignore ill illness image imagine immediate important improve inch
include includes income increase indeed individual indoor industry inform information injury inside
insist instead interest into invent invite involved iron island isle item itself jacket january jar
jaw jealous jeans jelly jewel job jobs join joke journey joy judge juice july jump june jungle
junior just justice keep kept kettle key kick kid kidney kill killer kind kindly king kingdom kiss
kit kitchen knee knew knife knock know knowledge known lab label labor lack ladder lady laid lake
lamp land lane language large last late later laugh laundry law lawn lay layer lazy lead
leader leaf leak lean learn least leather leave leaving lecture led left leg legal lemon lend length
less lesson lest let letter level library lid lie life lift light lighter lightly like likely limb
lime limit line lines link lion lip liquid list listen little live living load loaf loan location
lock log lone lonely long longer look looking loop loose lord lorry lose loss lost lot loud love
lovely low lower lowest luck lucky lump lunch lung machine mad made magazine magic maid mail main
major make making male mall mama man manage manner many map march margin mark market marriage marry
mask mass master mat match material matter maximum maybe meal mean meaning measure meat medal
medicine meet meeting melt member memory mend mental mention menu merely mess message met metal
method mice middle midnight might mild mile military milk mill million mind mine mineral minimum
mint minute mirror miss missing mist mistake mix mixed moan model modern mold mom moment monday
money monkey month moon moral more morning most mostly moth mother motion motor mountain mouse mouth
move movement movie moving much mud mug muscle museum music must myself mystery nail naked name
narrow nation natural nature near nearby nearly neat necessary neck need needing needle negative
neighbor neither nerve nervous nest net never new news newspaper next nice night nine ninety noble
nod noise none noon nor normal north nose not note nothing notice novel november now nowhere number
nurse nut oak oar oat object obtain ocean october odd off offer office officer often oil old olive
once one only open opening operate opinion opposite or orange order ordinary original other ought
our ourselves out outdoor outside oven over overall owe own owner pace pack package pad page paid
pain paint pair palace pale palm pan pants paper parent park part particular partner party pass
passage past paste path patient pattern pause paw pay payment pea peace peach pear pen pencil people
pepper perfect perform perhaps period person personal pet phone photo physical piano pick picture
pie piece pig pile pill pillow pilot pin pine pink pipe pit place plain plan plane planet plant
plastic plate play plea pleasant please pleasure plenty plot plow plug plus pocket poem poet point
poison poke pole police polite poll pond pool poor pop popular population port pose position
positive possible post pot potato pound pour powder power powerful practice praise prayer prefer
prepare present president press pressure pretty prevent previous price pride prince print prison
private prize probably problem produce product program progress promise proof proper property
protect proud prove provide public pull pump punch pupil pure purple purpose push put quality quart
quarter queen question quick quickly quiet quit quite quiz rabbit race rack radio rag rail railway
rain raise ran range rank rare rate rather raw reach read ready real reality really rear reason
receive recent record recover red reduce refuse regular relationship relative relax release remain
remember remove rent repair repeat reply report require required rescue respond response rest result
return reward rhythm rib ribbon rice rich ride right ring rinse rip rise risk river road roar rob
rock rod roll roof room root rope rose rot rough round route row royal rub rubber rude rug rule
rumor run running rush rust sack sad sadly safe safely safety said sail salad salary salt same
sample sand sat satisfy saturday sauce save saw say saying scale scare scene school science scissors
score scratch screen screw sea seal search season seat second secret section secure see seed seeing
seek seem seldom select self sell send senior sense sentence separate september serious servant
serve service set settle seven seventy several sew shade shadow shake shall shame shape share sharp
shave she sheep sheet shelf shell shine ship shirt shiver shock shoe shoot shop shore short shot
should shoulder shout show shower shut shy sick sickness side sigh sight sign signal silent silk
silly silver similar simple simply sin since sing single sink sip sir sister sit sitting situation
six sixty size skill skin skip skirt sky slap sleep sleepy sleeve slice slide slight slightly slim
slip slope slow slowly small smart smell smile smoke smooth snack snake sneeze snow soap social sock
soft soil sold soldier solid solution solve some somebody somehow someone something sometimes
somewhere son song soon sore sorry sort soul sound soup sour source south space spare speak special
specific speech speed spell spend spice spider spin spirit spit spite split spoil spoon sport spot
spray spread spring spy squad square stack staff stage stair stamp stand standard star start state
station stay steady steak steal steam steel steep stem step stick stiff still sting stir stock
stomach stone stood stop store storm story stove straight strange stranger strap straw stream street
strength stress stretch strict strike string strip strong stuck student study stuff stung stupid
subject succeed success such sudden suddenly sugar suggest suit sum summer sun sunburn sunday sunny
sunshine supper supply support suppose sure surface surprise surround swallow swan swear sweat
sweater sweep sweet swell swim swing switch swollen sword system table tablet tail take taking tale
talk tall tank tap tape task taste tax taxi tea teach teacher team tear telephone television tell
temperature temple ten tender tennis tent term terrible test than thank that the their theirs them
themselves then there therefore these they thick thief thin thing think third thirsty thirteen
thirty this thorn thorough those though thought thousand thread three throat through throw thumb
thunder thursday thus tick ticket tide tidy tie tight till time tin tiny tip tire tired title toad
toast today toe together toilet told tomato tomorrow tone tongue tonight tool tooth toothache top
total touch tough tour toward towel tower town toy trace track trade traffic trail train trap travel
tray treat tree trend trial triangle trick trip troop trouble truck true trunk trust truth try tub
tube tuesday tug tummy tune turkey turn twelve twenty twice twin twist two type ugly umbrella uncle
under understand underwear unhappy uniform unit unknown unless until unusual upon upper upset
upstairs urge urgent use used useful useless usual usually vacation valid valley valuable value van
variety various vegetable vehicle very victory video view village vine visit visitor voice volume
vote wage wait wake walk wall wander want wanting war warm warn wash wasp waste watch water wave wax
way weak wealth weapon wear weather wedding wednesday weed week weekend weigh weight welcome well
went were west western wet whale what whatever wheat wheel when whenever where whether which while
whip whisper white who whole whom whose why wide widow width wife wild will willing win wind window
wine wing wink winter wipe wire wise wish wit with within without woke wolf woman won wonder
wonderful wood wooden wool word wore work worker world worm worry worse worst worth would wound wrap
wrist write writer written wrong yard yarn year yell yellow yes yesterday yet yolk you young younger
your yours yourself youth zero zone
`;

export const COMMON_WORDS: ReadonlySet<string> = new Set(RAW.split(/\s+/).filter((w) => w !== ""));
