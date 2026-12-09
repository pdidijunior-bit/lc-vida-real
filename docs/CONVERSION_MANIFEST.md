# Manifesto Técnico de Conversão e Arquitetura — Luanda Capital

## 1. Localização da Nova Concessionária de Carros Calatona (Opção A)
- **Parcela Comercial Livre (`SOUTH_EAST_OUTER`)**: a leste do `supermarket_supermais` (`maxX: 1310`).
- **Coordenadas**: `position: { x: 1394, y: 0, z: 439 }`, `rotationY: 0` (frente para Norte na via `zRoad = 320`, margem livre para a via `xRoad = 1500` e 166m de afastamento do corredor de alta tensão `x = 1640`).
- **Limites da Parcela**: `minX: 1314, maxX: 1474, minZ: 342, maxZ: 536` (`160m × 194m = 31.040 m²`).
- **Preservação**: `UsedCarAuction.js` (`X:-684, Z:440`), todas as 412 vivendas, estradas, edifícios públicos e o `LC200 V8` mantêm-se 100% intactos.

## 2. Pipeline Offline de Conversão (`/scripts/convert-assets.mjs` + `convert_geometry.py`)
1. **Leitura Segura de JSON**: remoção de comentários `//`, `/* */` e vírgulas finais antes de validar cada geometria.
2. **Normalização de Texturas**:
   - Correção automática de `content-13/textures/entity/black_hawk.png` (JPEG mascarado como `.png` -> PNG RGBA real).
   - Redimensionamento de texturas excessivas (`2048px` -> máx `1024px` WebGL1-friendly) preservando detalhes de painel e pintura.
   - Conversão de todas as variantes de pintura originais por veículo (`colorVariants`).
3. **Geometria WebGL1 Stride-8 (`[px, py, pz, nx, ny, nz, u, v]`)**:
   - Separação hierárquica por papel funcional: `body`, `glass`, `emissive`, `wheelFL`, `wheelFR`, `wheelRL`, `wheelRR`, `steeringWheel`, `doors`, `hood`, `trunk`, `rotors`/`nacelles` (V-22), `turret` (M1A2), `handlebars` (motos).
   - **Extração espacial de rodas** para modelos `poly_mesh` de 1 osso (`mclarensenna`, `mclarensennagtr`, `lamborghinigtconcept`, `lamborghini`, `ford`, `q12s`, `ferrarife` onde `wheel3_4` junta as traseiras).
   - **Decimação preservando silhueta** para malhas pesadas (`lamborghinigtconcept` ~189k -> ~32k tris; `discovery` ~163k -> ~36k tris) mantendo < 40k tris/veículo no mundo.
   - **Normalização métrica real**: ajuste automático da altura do pneu ao chão (`minY = 0.0`) e comprimento real segundo ficha técnica (m).
   - **Interiores**: preservação integral dos interiores originais (`spitfire`, `r31`, `scion`, `n74`, `stratos`, `discovery`, `spark`, `bently`, `m5`, `tosca`, `sm525v`, `p8`); geração de cockpit completo categoria-específico apenas para modelos externos (`senna`, `senna_gtr`, `vision_gt`, `terzo_millennio`, `ford_gt`, `q12s`, `sodvic_truck`, `ferrari_f8`).
4. **Áudio Real `.ogg` + Web Audio**:
   - Extração normalizada dos `.ogg` de arranque, condução, portas, capô e impacto para `/public/assets/vehicles/audio/`.
5. **Céu & Nuvens**:
   - Extração de `cubemap_0..5.png` e `clouds.png` para `/public/assets/sky/` integrando cúpula atmosférica e nuvens em camadas no `LC ENGINE`.

## 3. Classificação Final dos Veículos
- **Carros Civis da Concessionária (19 modelos, 2.5M — 750M VL)**:
  - Compactos & Sedãs: `chevrolet_spark_m300`, `cybox_q12s`, `daewoo_tosca`, `samsung_sm525v`, `scion_tc_at20`
  - Comerciais: `sodvic_box_truck`
  - SUVs & Luxo: `land_rover_discovery_4`, `bmw_m5_2021`, `bentley_continental_gt_conv`
  - Clássicos & Rally: `triumph_spitfire_mk4`, `nissan_skyline_r31_gtsr`, `lancia_stratos_hf`
  - Super & Hipercarros: `hyundai_n_vision_74`, `ford_gt`, `ferrari_f8_tributo`, `mclaren_senna`, `mclaren_senna_gtr`, `lamborghini_terzo_millennio`, `lamborghini_v12_vision_gt`
- **Módulo Motociclos (`src/lc-motorcycles/`)**: `ktm_1290_super_duke_r`, `bmw_hp4_race`, `honda_supra_x_125`, `cybox_zlsb97` (+ bicicletas `bmx`, `mountain`, `cruiser`). Inclinação em curva, empinar e queda por limite de equilíbrio.
- **Módulo Aviação VTOL (`src/lc-aviation/`)**: `v22_osprey` (aeronave tilt-rotor de rotores basculantes — **não** helicóptero convencional), posicionado em pad de testes próprio fora da venda civil.
- **Reserva Especial / Militar (`src/lc-special/`)**: `m1a2_abrams`, `p8_poseidon` + ganchos para futura frota policial, fora da loja civil.
