"""Cargo District · ComfyUI ayrıntılı nesne tarifleri (v2).
Her kimlik: (İngilizce ad, en-boy, [ayrıntı cümlecikleri]).
En-boy: 'kare' 1024×1024 · 'genis' 1344×768 · 'uzun' 832×1216.
Cümlecikler isim öbeği olarak yazıldı: SDXL'de virgülle, Flux'ta doğal cümle içinde kullanılır.
"""

DETAY = {
 # ---------------- A · Araçlar
 'veh_van': ('small delivery panel van', 'genis', [
   'a compact boxy body with softly rounded corners and a short sloped hood',
   'cream painted body with a petrol blue lower stripe and petrol blue bumpers',
   'a large windshield and two small side windows only at the front cabin',
   'a sliding side door outline on the cargo section and rear double doors',
   'four chunky black rubber wheels with simple gray hubcaps',
   'small round headlights and a simple front grille without any badge',
   'side mirrors and a roof with a slight curve',
   'vehicle facing toward the front-left of the image, whole van from bumper to bumper visible']),
 'veh_medium': ('medium box delivery truck', 'genis', [
   'a short rounded petrol blue cab and a separate tall cream cargo box behind it',
   'the cargo box about twice as long as the cab and slightly taller than the cab roof',
   'a rear roll-up door with horizontal ribs on the back of the box',
   'single front wheels and dual rear wheels, six chunky black tires in total',
   'a big windshield, round headlights, small orange side marker lights',
   'a dark chassis rail visible under the box between the wheels',
   'no lettering or logo anywhere on the box',
   'truck facing the front-left, the complete truck including the rear door visible']),
 'veh_truck': ('semi truck with a long cargo trailer', 'genis', [
   'a petrol blue cab-over tractor unit with a rounded roof fairing',
   'a long cream box trailer, about three times the length of the tractor, connected by a visible fifth-wheel coupling',
   'six chunky wheels on the tractor and six on the trailer rear axles',
   'trailer landing legs folded under the front of the trailer',
   'two short vertical exhaust stacks behind the cab',
   'plain trailer sides with subtle panel seams and no text',
   'the full length of tractor and trailer visible with empty space before the bumper and after the trailer doors']),
 'veh_forklift': ('compact warehouse forklift', 'kare', [
   'a short rounded yellow body with a dark gray counterweight at the back',
   'a tall dark gray mast at the front with two flat steel forks lowered near the floor',
   'a small overhead protective cage made of thin dark bars over an empty seat',
   'a small steering wheel and a simple control lever',
   'two big front tires and two small rear tires, all black',
   'a small amber warning light on top of the cage',
   'forklift facing the front-left, forks fully visible']),
 'veh_tractor': ('small farm tractor', 'kare', [
   'a bright red-orange hood and body with cream wheel rims',
   'two very large rear tires with deep chunky treads and two small front tires',
   'a small rounded cabin with a flat roof and large windows',
   'a short vertical exhaust pipe on the hood',
   'a simple rear hitch bar',
   'mudguards over the rear wheels',
   'tractor facing the front-left, all four wheels visible']),
 'veh_plane': ('chunky cargo airplane', 'genis', [
   'a short wide rounded fuselage in cream with one turquoise stripe along the side',
   'high-mounted straight wings with two small round jet engines hanging under them',
   'a T-shaped tail with a turquoise tail fin and no emblem',
   'a raised rear cargo ramp door under the tail',
   'small round cockpit windows and short sturdy landing gear',
   'whole aircraft visible from nose to tail and wingtip to wingtip, plenty of space around the wingtips']),
 'veh_ship': ('small stylized container ship', 'genis', [
   'a dark navy hull with a red lower waterline band and a rounded bow',
   'a cream bridge tower with dark windows at the stern',
   'four short rows of colorful plain shipping containers stacked two high on the deck',
   'a short funnel behind the bridge tower',
   'simple railings along the deck edge',
   'ship shown out of the water as a standalone model, full hull visible from bow to stern']),
 'veh_tug': ('small harbor tug boat', 'kare', [
   'a short rounded red hull with a cream upper cabin',
   'thick black rubber fenders around the whole hull',
   'a small bridge with wide windows and a short mast with a lamp',
   'a little funnel and a towing bollard on the rear deck',
   'boat shown out of the water as a standalone model, entire hull visible']),
 # ---------------- B · Oyuncu tesisleri
 'bld_depot_1': ('small logistics warehouse', 'kare', [
   'a single-story rectangular building with cream plaster walls and a blue corrugated metal gable roof',
   'one large gray roll-up loading door on the front facade, half open with warm light inside',
   'a raised concrete loading dock in front of the door with a short ramp and yellow-black safety stripes on the dock edge',
   'two wooden pallets stacked with kraft cardboard boxes beside the dock',
   'a small side door and two small windows with blue frames',
   'a simple wall lamp above the loading door',
   'a square concrete base plate exactly the size of the building footprint',
   'whole building including roof ridge and loading dock visible']),
 'bld_depot_2': ('medium logistics warehouse', 'kare', [
   'a wider single-story warehouse with cream walls and a blue corrugated roof with three rooftop skylights',
   'two large roll-up loading doors side by side on the front facade',
   'a long raised loading dock with two ramps and yellow-black safety edges',
   'pallets with stacked kraft boxes and a small hand pallet truck outside',
   'a small office corner with a window and a door on one side',
   'a square concrete base plate matching the footprint',
   'entire building visible with space around it']),
 'bld_depot_3': ('large modern distribution center', 'kare', [
   'a long two-level warehouse block with light gray metal walls and a turquoise accent stripe',
   'three loading docks with dock shelters and roll-up doors',
   'rows of dark blue solar panels on the flat roof',
   'a small two-story glass office block attached to one corner',
   'a few pallets of boxes and a parked forklift near the docks',
   'a square concrete base plate matching the footprint',
   'complete building visible, nothing touching the image edges']),
 'bld_farm': ('cozy farm compound', 'kare', [
   'a red wooden barn with white trim, white X-shaped door braces and a dark gray gable roof',
   'one round light gray grain silo with a domed top standing next to the barn',
   'a short wooden rail fence running along two sides of a square grassy base plate',
   'a few wooden crates of vegetables and a hay bale near the barn door',
   'a small water trough and a tiny tree in one corner',
   'barn, silo and fence all fully visible on one square grass tile']),
 'bld_processor': ('small food processing plant', 'kare', [
   'a cream industrial building with an orange accent band and a low shed roof',
   'two short round stainless steel tanks with ladders on one side',
   'a covered conveyor bridge connecting the tanks to the main hall',
   'one roll-up loading bay with a small dock',
   'a few roof vents and one short pipe',
   'a square concrete base plate matching the footprint',
   'complete plant visible with empty space around it']),
 'bld_factory': ('small friendly factory', 'kare', [
   'a blue-walled factory hall with a cream sawtooth roof made of four slanted roof segments with skylights',
   'one short red brick chimney with a white top band',
   'a front loading bay with a roll-up door and a stack of blue boxes on a pallet',
   'large factory windows with cream frames along the side',
   'a square concrete base plate matching the footprint',
   'whole factory including the chimney top visible']),
 'bld_materials': ('building materials yard', 'kare', [
   'a small brick kiln building with a tall square brick chimney',
   'neat stacks of red bricks on pallets and stacks of light timber planks',
   'a small yellow gantry crane over the storage area',
   'a pile of sand and a cement silo on short legs',
   'a low fence around a square gravel base plate',
   'entire yard and chimney top visible']),
 'bld_market': ('small neighborhood grocery store', 'kare', [
   'a one-story corner shop with warm cream walls and a flat roof with a small parapet',
   'a red and white striped fabric awning over the front',
   'a large shop window showing shelves of colorful produce, no text on the glass',
   'wooden crates of red apples, oranges and green vegetables on a stand out front',
   'a glass front door with a small step',
   'a small square paved base plate matching the footprint',
   'whole shop and awning visible']),
 'bld_mall': ('compact shopping mall', 'genis', [
   'a wide two-story building with cream facade panels and turquoise accent bands',
   'a big curved glass entrance canopy in the center',
   'large display windows on the ground floor, no signs or text',
   'a small rooftop parking area with three tiny cars',
   'a few planters with round shrubs along the front',
   'a rectangular paved base plate matching the footprint',
   'full width of the building visible with margin on both sides']),
 'bld_hotel': ('boutique seaside hotel', 'kare', [
   'a three-story building with white plaster walls and a terracotta tile hip roof',
   'blue wooden shutters on every window',
   'small balconies with white railings and potted red geraniums',
   'an arched entrance with a small canopy and two potted palms',
   'a little rooftop terrace with an umbrella on one side',
   'a paved base plate matching the footprint',
   'whole hotel including roof visible']),
 'bld_air_terminal': ('small air cargo terminal', 'genis', [
   'a hangar-like hall with a curved silver metal roof and cream walls',
   'one huge sliding hangar door, partly open',
   'a short slim control tower with a glass cab attached to one side',
   'a few rounded air cargo containers on dollies in front',
   'a rectangular concrete apron base plate matching the footprint',
   'entire terminal and tower top visible']),
 'bld_quay_crane': ('harbor container gantry crane', 'uzun', [
   'a turquoise steel A-frame structure on four tall legs with wheels at the bottom',
   'a long horizontal boom sticking out to the front over the water side',
   'a small operator cabin hanging under the boom',
   'a container spreader hanging from cables under the trolley',
   'diagonal cross braces between the legs',
   'whole crane from wheels to the top of the frame and the full boom visible']),
 # ---------------- C · Şehir hizmetleri
 'svc_park': ('small city park tile', 'kare', [
   'a square grass base plate with a curved light stone path crossing it',
   'three round stylized trees of different sizes',
   'a wooden bench and a small lamp post beside the path',
   'two colorful flower beds with red and yellow flowers',
   'a tiny round pond with a stone rim',
   'the whole square tile visible with empty space around its edges']),
 'svc_school': ('small two-story school building', 'kare', [
   'warm yellow walls and a terracotta tile roof',
   'a small bell tower on top of the roof',
   'rows of large windows with white frames',
   'a front entrance with steps and a small canopy',
   'a little playground on one side with a slide and a swing',
   'a paved base plate matching the footprint',
   'complete school and bell tower visible']),
 'svc_clinic': ('small health clinic', 'kare', [
   'a one-story building with white walls and teal trim',
   'a flat roof with a low parapet',
   'a simple green leaf emblem above the entrance, no letters',
   'a wide glass entrance door under a curved canopy',
   'a small ramp with a railing next to the steps',
   'two potted shrubs by the door',
   'a paved base plate matching the footprint',
   'whole building visible']),
 'svc_fire': ('small fire station', 'kare', [
   'red brick walls and a dark gray flat roof',
   'two large white garage doors with small windows',
   'a slim square hose drying tower on one side',
   'a red lamp above each garage door',
   'a concrete apron in front of the doors',
   'a paved base plate matching the footprint',
   'entire station and tower top visible']),
 'svc_police': ('small police station', 'kare', [
   'navy blue lower walls and white upper walls',
   'a flat roof with a small antenna',
   'a blue lamp mounted above the front door',
   'a short flight of steps with railings',
   'small windows with dark frames',
   'a paved base plate matching the footprint',
   'whole building visible']),
 'svc_fun': ('small amusement center', 'kare', [
   'a colorful circus-like tent roof with red, yellow and turquoise segments',
   'a tiny ferris wheel with six small cabins on one side',
   'a small ticket booth with a striped awning',
   'string lights hanging between two poles',
   'a paved base plate matching the footprint',
   'whole attraction including the top of the ferris wheel visible']),
 'svc_plaza': ('small stone town square', 'kare', [
   'a square base plate paved with light cream stone tiles in a pattern',
   'a round two-tier stone fountain in the center',
   'four classic street lamps at the corners',
   'two wooden benches and four potted olive trees',
   'the complete square tile visible with margin around it']),
 # ---------------- D · Konut ve şehir dekoru
 'city_house_garden': ('small mediterranean house', 'kare', [
   'a two-story cube-shaped house with white plaster walls',
   'a terracotta tile hip roof with a small chimney',
   'blue wooden shutters on four windows and a blue front door',
   'a small front garden with a low white wall and a gate',
   'a lemon tree and pots of flowers in the garden',
   'a square base plate matching the footprint',
   'whole house and garden visible']),
 'city_apartment': ('four-story mediterranean apartment building', 'uzun', [
   'cream plaster walls and a terracotta tile roof',
   'small balconies with simple dark railings on every floor',
   'green shutters on the windows',
   'a ground-floor entrance with an arched doorway',
   'a few potted plants on the balconies',
   'a square base plate matching the footprint',
   'entire building from base to roof visible']),
 'city_shop': ('tiny corner shop', 'kare', [
   'a one-story cube with pastel peach walls and a flat roof',
   'a green and white striped awning',
   'a display window with colorful goods, no text',
   'a wooden door and one potted plant',
   'a small square base plate',
   'whole shop visible']),
 'city_cafe': ('tiny seaside cafe', 'kare', [
   'a small white building with a terracotta roof',
   'two small round tables with turquoise umbrellas outside',
   'a few chairs and string lights over the terrace',
   'a big front window and an open door',
   'a small square paved base plate',
   'whole cafe and terrace visible']),
 'city_tower': ('modest downtown office tower', 'uzun', [
   'an eight-story tower with cream stone corners and blue-tinted glass windows',
   'a stepped crown at the top with a small flat roof',
   'a ground-floor lobby with a glass entrance canopy',
   'subtle horizontal bands between floors',
   'a square base plate matching the footprint',
   'whole tower from base to top visible with space above it']),
 'city_shed': ('small wooden storage shed', 'kare', [
   'weathered light wood plank walls',
   'a single-slope corrugated metal roof',
   'one wooden door with a small window',
   'a few tools and a barrel beside it',
   'a small square dirt base plate',
   'whole shed visible']),
 'city_site': ('small construction site tile', 'kare', [
   'a square dirt base plate surrounded by a low orange safety fence',
   'a half-built brick wall with wooden scaffolding around it',
   'a small orange cement mixer and a wheelbarrow',
   'stacks of bricks and timber planks on pallets',
   'a little yellow traffic cone in one corner',
   'the whole square tile visible']),
 'city_bridge': ('short stone arch road bridge segment', 'genis', [
   'one rounded stone arch made of light cream blocks',
   'a dark asphalt road deck on top with a cream center line',
   'low stone parapets on both sides',
   'a straight rectangular segment that can tile with copies of itself',
   'complete segment visible including both ends']),
 'city_lighthouse': ('coastal lighthouse', 'uzun', [
   'a round tapered white tower with two red horizontal bands',
   'a glass lantern room with a dark red domed cap at the top',
   'a small balcony railing around the lantern room',
   'a stone base with a small door and steps',
   'entire lighthouse from base to the tip of the cap visible with space above']),
 # ---------------- E · Doğa, tarla ve küçük nesneler
 'nat_olive_tree': ('stylized olive tree', 'kare', [
   'a short twisted gray-brown trunk splitting into two thick branches',
   'a round fluffy canopy made of several silver-green leaf clusters',
   'a few tiny dark olives visible in the leaves',
   'a small round patch of dry soil at the base',
   'whole tree from roots to top of the canopy visible']),
 'nat_cypress': ('tall slim cypress tree', 'uzun', [
   'a narrow flame-shaped dark green canopy with a rounded tip',
   'a short brown trunk visible at the bottom',
   'soft layered leaf clumps',
   'a small round soil patch at the base',
   'full tree height visible with space above the tip']),
 'nat_pine': ('stylized umbrella pine tree', 'kare', [
   'a tall slightly curved reddish-brown trunk',
   'a flat wide umbrella-shaped dark green canopy on top',
   'a few branches visible under the canopy',
   'a small round soil patch at the base',
   'entire tree including the full width of the canopy visible']),
 'nat_hedge': ('short boxy garden hedge', 'kare', [
   'a rectangular green hedge block with rounded edges',
   'leafy bumpy surface texture',
   'about knee height relative to a person',
   'a thin soil strip at the base',
   'whole hedge visible']),
 'crop_wheat': ('square patch of golden wheat field', 'kare', [
   'a square tile of brown soil with neat straight rows',
   'dense golden wheat stalks with stylized ears filling the tile',
   'stalks all about the same height and slightly leaning in one direction',
   'a thin visible soil border around the edges',
   'the entire square tile visible from a three-quarter view with space around it']),
 'crop_corn': ('square patch of corn field', 'kare', [
   'a square tile of brown soil with straight rows',
   'tall green corn stalks with long leaves',
   'yellow corn cobs with green husks on the stalks',
   'a thin soil border around the edges',
   'the entire square tile visible with space around it']),
 'crop_sunflower': ('square patch of sunflower field', 'kare', [
   'a square tile of brown soil with straight rows',
   'tall sunflowers with bright yellow petals and dark brown centers',
   'all flower heads facing the same direction toward the viewer',
   'green leaves along the stems',
   'a thin soil border around the edges',
   'the entire square tile visible with space around it']),
 'crop_olive': ('square olive grove patch', 'kare', [
   'a square tile of dry light brown soil and patches of dry grass',
   'two small olive trees with twisted trunks and silver-green canopies',
   'a few fallen leaves and small stones',
   'a thin border around the edges',
   'the entire square tile visible with space around it']),
 'prop_pallet': ('wooden pallet stacked with cardboard boxes', 'kare', [
   'a light wooden pallet with visible slats and gaps',
   'six kraft brown cardboard boxes stacked in two layers',
   'plain beige packing tape on each box, no labels or printing',
   'boxes slightly different sizes for a natural look',
   'whole pallet and top box visible']),
 'prop_container': ('single shipping container', 'genis', [
   'a long rectangular steel container with corrugated side walls',
   'plain solid terracotta red paint, no logos or numbers',
   'double doors with vertical locking bars on one end',
   'darker corner castings at all eight corners',
   'full length of the container visible']),
 'prop_tank': ('small cylindrical storage tank', 'kare', [
   'a vertical cream cylinder with a slightly domed top',
   'a thin ladder running up one side to a small top railing',
   'a short pipe and valve near the bottom',
   'four short legs on a small concrete pad',
   'whole tank visible']),
 'prop_bench': ('wooden park bench', 'genis', [
   'three warm wooden seat slats and two backrest slats',
   'dark green curved cast metal legs and armrests',
   'simple rounded edges',
   'whole bench visible']),
 'prop_lamp': ('classic street lamp post', 'uzun', [
   'a slim dark green metal post with a decorative base',
   'a single lantern head with four glass sides and a small cap',
   'a warm yellow bulb visible inside the lantern',
   'entire lamp from base to top visible with space above']),
 'prop_fountain': ('small round stone fountain', 'kare', [
   'a wide round cream stone basin filled with turquoise water',
   'a smaller second basin on a central column',
   'a small water spout on top',
   'simple carved rim details',
   'whole fountain visible']),
 'prop_flag': ('flagpole with a plain pennant', 'uzun', [
   'a slim white pole on a small square stone base',
   'a plain turquoise triangular pennant flag near the top, no emblem or text',
   'a small round ball cap on top of the pole',
   'entire pole from base to tip visible']),
 'prop_barrel': ('metal barrel', 'kare', [
   'a cylindrical steel drum painted plain blue',
   'two raised rings around the middle and rounded rims',
   'a small cap on the lid',
   'whole barrel visible']),
}

BOYUT = {'kare': '1024×1024', 'genis': '1344×768', 'uzun': '832×1216'}

KADRAJ_SDXL = ('(entire object fully visible:1.4), (zoomed out:1.3), (wide empty margin around the object on all sides:1.3), '
               'object centered and filling about 60 percent of the frame, nothing touching the image edges')
STIL_SDXL = ('three-quarter isometric view from the front-left, slightly elevated camera, orthographic look, '
             'low-poly stylized 3D game asset, toy-like miniature, chunky rounded shapes, smooth matte flat colors, '
             'soft studio lighting from the top-left, plain light gray seamless background, no ground, no scenery')
NEGATIF_SDXL = ('(cropped:1.4), (out of frame:1.4), (cut off:1.3), partially visible, close-up, macro, zoomed in, tight framing, '
                'object touching the image edges, text, letters, numbers, logo, brand, watermark, signature, people, '
                'multiple objects, duplicate, background scene, landscape, ground plane, floor, heavy shadow, photorealistic, '
                'noise, grain, blurry, lowres, deformed, extra wheels, floating parts, fisheye, top-down view, side view only')


def sdxl(kid):
    ad, _, parca = DETAY[kid]
    return f'(a single {ad}:1.3), ' + ', '.join(parca) + ', ' + KADRAJ_SDXL + ', ' + STIL_SDXL


def flux(kid):
    ad, _, parca = DETAY[kid]
    kadraj = [x for x in parca if 'visible' in x]
    govde = [x for x in parca if 'visible' not in x]
    ic = ', '.join(govde[:-1]) + (', and ' + govde[-1] if len(govde) > 1 else govde[0])
    son = (' Framing: ' + '; '.join(kadraj) + '.') if kadraj else ''
    return (f'A low-poly stylized 3D game asset of a single {ad}, shown alone and completely inside the frame. '
            f'The camera is zoomed out so there is a wide empty margin on every side and no part of the object touches the image edges; '
            f'the object fills about sixty percent of the image. It has {ic}.{son} '
            'Three-quarter isometric view from the front-left, slightly from above, orthographic look. '
            'Toy-like miniature style with chunky rounded shapes, smooth matte flat colors and soft light from the top-left. '
            'Plain light gray seamless studio background with no ground, no scenery, no text, no letters, no logos and no people.')
