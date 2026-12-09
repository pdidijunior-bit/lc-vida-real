# Auditoria Económica VL e Escala de Preços — Luanda Capital

## 1. Diagnóstico do Estado Atual
- O sistema de segurança autoritativo (`src/server/VehicleSecurityStore.js`) inicializa o jogador padrão `player_kairo_01` com `balanceVL: 2500` (carteira física / dinheiro em mão) e os artigos das lojas comerciais custam entre `25 VL` e `350 VL`:
  - `water_bottle`: `25 VL`
  - `soda_can`: `40 VL`
  - `cigarette`: `65 VL`
  - `adrenaline`: `220 VL`
  - `repair_kit`: `350 VL`
- Os testes automatizados existentes (`src/tests/luanda_modules.test.mjs`) verificam explicitamente:
  - `snap0.player.balanceVL === 2500`
  - Compras de loja deduzem diretamente de `balanceVL` (`2500 -> 1800 -> 1140`).
- Por este motivo, **alterar `player.balanceVL` arbitrariamente quebraria os testes existentes de lojas e inventário**.

## 2. Solução Arquitetural (Preservação + Progressão Económica Realista)
1. **Carteira em Dinheiro (`balanceVL`) preservada em `2.500 VL`** para compras quotidianas (água, refrigerante, cigarro, adrenalina, kit de reparo) mantendo 100% de compatibilidade com os testes e lojas existentes.
2. **Conta Bancária & Cartão Multicaixa / Crédito (`bankBalanceVL`)**:
   - Nova conta bancária autoritativa associada ao jogador no `VehicleSecurityStore.js`, permitindo pagar veículos na **Concessionária de Carros Calatona** via **Cartão Bancário** (`paymentMethod: 'card'`) ou **Dinheiro Vivo** (`paymentMethod: 'cash'`) — ambos validados no servidor.
   - Inclui operações seguras de depósito/levantamento e recompensas de progressão urbana (serviços logísticos, contratos empresariais, missões e transferências bancárias), mantendo saldo inicial bancário funcional (`bankBalanceVL: 850.000.000 VL` ou configurável em teste/sessão sem tocar no `balanceVL: 2500`).
3. **Proposta de Progressão Económica no Mundo**:
   - **Nível 1 (Início — 2.500 VL em mão)**: Pagamento de consumíveis, manutenção básica e pequenas despesas diárias.
   - **Nível 2 (Comércio & Serviços — 2.500.000 a 15.000.000 VL)**: Entregas comerciais (Box Truck), condução profissional e acesso a citadinos, compactos e sedãs (`Chevrolet Spark M300`, `CYBOX Q12S`, `Daewoo Tosca`, `Samsung SM525V`).
   - **Nível 3 (Executivo & Desportivos Clássicos — 18.000.000 a 120.000.000 VL)**: Contratos executivos em Talatona (`Scion tC AT20`, `Triumph Spitfire Mk4`, `Nissan Skyline R31 GTS-R`, `Land Rover Discovery 4`, `BMW M5 Competition`, `Lancia Stratos HF`, `Bentley Continental GT Convertible`).
   - **Nível 4 (Elite & Coleção — 185.000.000 a 750.000.000 VL)**: Alta finança e colecionismo de topo (`Hyundai N Vision 74`, `Ford GT`, `Ferrari F8 Tributo`, `McLaren Senna`, `McLaren Senna GTR`, `Lamborghini Terzo Millennio`, `Lamborghini V12 Vision GT`).

## 3. Tabela Oficial de Preços VL (Limites Obrigatórios: 2.500.000 VL — 750.000.000 VL)
A escala VL segue valor próprio da economia ficcional de Luanda Capital (sem conversão direta EUR/USD), diferenciada por marca, raridade, ano, categoria e especificações técnicas reais pesquisadas:

| ID | Modelo | Ano | Categoria | Potência / Motor Real | Peso / Vel. Máx. | Preço VL |
|---|---|---|---|---|---|---:|
| `chevrolet_spark_m300` | Chevrolet Spark M300 | 2013 | Citadino Compacto | 85 cv · 1.25L I4 | 980 kg · 161 km/h | **2.500.000 VL** |
| `cybox_q12s` | CYBOX Q12S | 2020 | Compacto Urbano Desportivo | 132 cv · 1.6L I4 | 1.120 kg · 192 km/h | **4.200.000 VL** |
| `daewoo_tosca` | Daewoo Tosca V250 | 2009 | Sedã Médio | 159 cv · 2.5L I6 | 1.490 kg · 208 km/h | **5.800.000 VL** |
| `samsung_sm525v` | Renault Samsung SM525V | 2003 | Sedã Executivo V6 | 173 cv · 2.5L V6 | 1.455 kg · 207 km/h | **7.400.000 VL** |
| `sodvic_box_truck` | Box Truck Logístico | 2021 | Comercial Pesado | 210 cv · 5.2L Turbo Diesel | 4.850 kg · 130 km/h | **11.500.000 VL** |
| `scion_tc_at20` | Scion tC AT20 | 2011 | Coupé Desportivo | 180 cv · 2.5L I4 | 1.407 kg · 214 km/h | **14.800.000 VL** |
| `triumph_spitfire_mk4` | Triumph Spitfire Mk.4 | 1972 | Roadster Clássico | 75 cv · 1.3L I4 | 810 kg · 155 km/h | **22.000.000 VL** |
| `nissan_skyline_r31_gtsr` | Nissan Skyline R31 GTS-R | 1987 | Coupé Clássico Homologação | 210 cv · 2.0L RB20DET-R I6 | 1.345 kg · 235 km/h | **38.500.000 VL** |
| `land_rover_discovery_4` | Land Rover Discovery 4 | 2016 | SUV Premium 4x4 | 256 cv · 3.0L SDV6 | 2.580 kg · 180 km/h | **52.000.000 VL** |
| `bmw_m5_2021` | BMW M5 Competition | 2021 | Super Sedã AWD | 617 cv · 4.4L V8 Biturbo | 1.940 kg · 305 km/h | **78.000.000 VL** |
| `lancia_stratos_hf` | Lancia Stratos HF | 1974 | Ícone Rally Grupo 4 | 190–280 cv · 2.4L Dino V6 | 980 kg · 232 km/h | **96.000.000 VL** |
| `bentley_continental_gt_conv` | Bentley Continental GT Convertible | 2020 | Grand Tourer de Luxo | 626 cv · 6.0L W12 Biturbo | 2.368 kg · 333 km/h | **145.000.000 VL** |
| `hyundai_n_vision_74` | Hyundai N Vision 74 | 2022 | Coupé Conceito Hidrogénio/EV | 671 cv · FCEV + Dual Motor | 2.472 kg · 255 km/h | **210.000.000 VL** |
| `ford_gt` | Ford GT (2ª Geração) | 2020 | Supercarro Homologação | 660 cv · 3.5L EcoBoost V6 TT | 1.385 kg · 347 km/h | **320.000.000 VL** |
| `ferrari_f8_tributo` | Ferrari F8 Tributo | 2021 | Supercarro Italiano V8 | 710 cv · 3.9L V8 Biturbo | 1.435 kg · 340 km/h | **395.000.000 VL** |
| `mclaren_senna` | McLaren Senna | 2019 | Hipercarro de Pista | 789 cv · 4.0L V8 Biturbo | 1.309 kg · 335 km/h | **520.000.000 VL** |
| `mclaren_senna_gtr` | McLaren Senna GTR | 2020 | Hipercarro Track-Only | 814 cv · 4.0L V8 Biturbo | 1.188 kg · 338 km/h | **590.000.000 VL** |
| `lamborghini_terzo_millennio` | Lamborghini Terzo Millennio | 2018 | Protótipo Hipercarro Elétrico | ~838 cv · 4 Motores In-Wheel | 1.250 kg · 350 km/h | **665.000.000 VL** |
| `lamborghini_v12_vision_gt` | Lamborghini V12 Vision GT | 2020 | Hipercarro Exclusivo Topo de Gama | 819 cv · 6.5L V12 Híbrido | 1.120 kg · 355 km/h | **750.000.000 VL** |

> Nota: Todos os 19 modelos civis à venda na Concessionária Calatona cumprem rigorosamente o intervalo `[2.500.000 VL .. 750.000.000 VL]`, ocupando a `Lamborghini V12 Vision GT` o topo exato da escala (`750.000.000 VL`).
> O `Toyota Land Cruiser 200 V8 VX-R` já existente do jogador mantém-se preservado no mundo e pode figurar em exposição comemorativa, fora de venda duplicada.
> `V-22 Osprey` (VTOL), `M1A2 Abrams` (Reserva Militar), `P-8 Poseidon` (Reserva Aérea), motociclos e bicicletas pertencem a módulos separados e não estão à venda no showroom civil.
