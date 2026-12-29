# Diccionario inicial (catalán / castellano)

Datos de partida para la migración de la fase 1. Donde la tabla indica un `id`, vale ese. En los alimentos, que no lo indican, se forma con el nombre castellano sin tildes, con «n» en lugar de «ñ», en minúsculas y con `_` (`pina`, `pan_sin_gluten`). Un test compara este documento con la base de datos: todo cambio aquí necesita su migración.

**Los alérgenos son orientativos.** Debe revisarlos un profesional. En productos envasados manda la etiqueta. No añadir ni quitar alérgenos sin confirmarlo.

## Categorías

| id | grupo | Català | Castellano |
|---|---|---|---|
| huevo | proteina | Ou | Huevo |
| carne_blanca | proteina | Carn blanca | Carne blanca |
| carne_roja | proteina | Carn vermella | Carne roja |
| pescado_azul | proteina | Peix blau | Pescado azul |
| pescado_blanco | proteina | Peix blanc i marisc | Pescado blanco y marisco |
| legumbre | proteina | Llegum | Legumbre |
| queso | proteina | Formatge | Queso |
| hidrato | hidrato | Hidrats de carboni | Hidratos de carbono |
| verdura | verdura | Verdura i hortalisses | Verdura y hortalizas |
| fruta | fruta | Fruita | Fruta |
| lacteo | lacteo | Làctics | Lácteos |
| grasa | grasa | Greixos saludables | Grasas saludables |
| otro | otro | Altres | Otros |

## Alérgenos

| id | Català | Castellano |
|---|---|---|
| gluten | Gluten | Gluten |
| crustaceos | Crustacis | Crustáceos |
| huevos | Ous | Huevos |
| pescado | Peix | Pescado |
| cacahuetes | Cacauets | Cacahuetes |
| soja | Soja | Soja |
| leche | Llet i lactosa | Leche y lactosa |
| frutos_cascara | Fruits de closca | Frutos de cáscara |
| apio | Api | Apio |
| mostaza | Mostassa | Mostaza |
| sesamo | Sèsam | Sésamo |
| sulfitos | Sulfits | Sulfitos |
| altramuces | Tramussos | Altramuces |
| moluscos | Mol·luscs | Moluscos |

## Alimentos

### Huevo
| Català | Castellano | Alérgenos |
|---|---|---|
| Ou | Huevo | huevos |

### Carne blanca
| Català | Castellano | Alérgenos |
|---|---|---|
| Pollastre | Pollo | |
| Gall dindi | Pavo | |
| Conill | Conejo | |
| Llom de porc | Lomo de cerdo | |

### Carne roja
| Català | Castellano | Alérgenos |
|---|---|---|
| Vedella | Ternera | |
| Bou | Buey | |
| Xai | Cordero | |
| Costella de porc | Costilla de cerdo | |

### Pescado azul
| Català | Castellano | Alérgenos |
|---|---|---|
| Sardina | Sardina | pescado |
| Salmó | Salmón | pescado |
| Tonyina | Atún | pescado |
| Verat | Caballa | pescado |
| Seitó | Boquerón | pescado |
| Bonítol | Bonito | pescado |

### Pescado blanco y marisco
| Català | Castellano | Alérgenos |
|---|---|---|
| Bacallà | Bacalao | pescado |
| Lluç | Merluza | pescado |
| Rap | Rape | pescado |
| Llenguado | Lenguado | pescado |
| Orada | Dorada | pescado |
| Llobarro | Lubina | pescado |
| Gamba | Gamba | crustaceos |
| Llagostí | Langostino | crustaceos |
| Calamar | Calamar | moluscos |
| Sípia | Sepia | moluscos |
| Pop | Pulpo | moluscos |
| Musclo | Mejillón | moluscos |
| Cloïssa | Almeja | moluscos |

### Legumbre
| Català | Castellano | Alérgenos |
|---|---|---|
| Cigró | Garbanzo | |
| Llentia | Lenteja | |
| Mongeta seca | Alubia | |
| Pèsol | Guisante | |
| Fava | Haba | |
| Soja | Soja | soja |

### Queso
| Català | Castellano | Alérgenos |
|---|---|---|
| Formatge curat | Queso curado | leche |
| Formatge semi | Queso semicurado | leche |
| Formatge tendre | Queso tierno | leche |
| Formatge fresc | Queso fresco | leche |

### Hidratos de carbono
| Català | Castellano | Alérgenos |
|---|---|---|
| Pasta | Pasta | gluten |
| Pasta sense gluten | Pasta sin gluten | |
| Fideus | Fideos | gluten |
| Arròs | Arroz | |
| Cuscús | Cuscús | gluten |
| Quinoa | Quinoa | |
| Patata | Patata | |
| Moniato | Boniato | |
| Pa | Pan | gluten |
| Pa sense gluten | Pan sin gluten | |
| Civada | Avena | gluten |
| Cereals d'esmorzar | Cereales de desayuno | gluten |
| Massa de pizza | Masa de pizza | gluten |
| Coqueta d'arròs | Tortita de arroz | |
| Coqueta de blat de moro | Tortita de maíz | |

### Verdura y hortalizas
Sin alérgenos salvo apio.

| Català | Castellano |
|---|---|
| Albergínia | Berenjena |
| All | Ajo |
| Api (alérgeno: apio) | Apio |
| Bleda | Acelga |
| Bolet | Seta |
| Bròquil | Brócoli |
| Carbassa | Calabaza |
| Carbassó | Calabacín |
| Carxofa | Alcachofa |
| Ceba | Cebolla |
| Ceba tendra | Cebolleta |
| Cogombre | Pepino |
| Col | Col |
| Coliflor | Coliflor |
| Enciam | Lechuga |
| Escarola | Escarola |
| Espàrrec | Espárrago |
| Espinac | Espinaca |
| Mongeta tendra | Judía verde |
| Pastanaga | Zanahoria |
| Pebrot groc | Pimiento amarillo |
| Pebrot verd | Pimiento verde |
| Pebrot vermell | Pimiento rojo |
| Porro | Puerro |
| Ruca | Rúcula |
| Tomàquet | Tomate |
| Xampinyó | Champiñón |

### Fruta
Sin alérgenos de la lista.

| Català | Castellano |
|---|---|
| Albercoc | Albaricoque |
| Cirera | Cereza |
| Kiwi | Kiwi |
| Llimona | Limón |
| Maduixa | Fresa |
| Magrana | Granada |
| Mandarina | Mandarina |
| Mango | Mango |
| Meló | Melón |
| Nabiu | Arándano |
| Pera | Pera |
| Pinya | Piña |
| Plàtan | Plátano |
| Poma | Manzana |
| Préssec | Melocotón |
| Raïm | Uva |
| Síndria | Sandía |
| Taronja | Naranja |

### Lácteos
| Català | Castellano | Alérgenos |
|---|---|---|
| Llet semidesnatada | Leche semidesnatada | leche |
| Iogurt no ensucrat | Yogur no azucarado | leche |

### Grasas saludables
| Català | Castellano | Alérgenos |
|---|---|---|
| Oli d'oliva | Aceite de oliva | |
| Alvocat | Aguacate | |
| Hummus | Hummus | sesamo |
| Nou | Nuez | frutos_cascara |
| Avellana | Avellana | frutos_cascara |
| Ametlla | Almendra | frutos_cascara |
| Anacard | Anacardo | frutos_cascara |
| Festuc | Pistacho | frutos_cascara |
| Pinyó | Piñón | |
| Cacauet | Cacahuete | cacahuetes |
| Llavor de carbassa | Semilla de calabaza | |
| Llavor de gira-sol | Semilla de girasol | |

### Otros
| Català | Castellano | Alérgenos |
|---|---|---|
| Pernil cuit | Jamón cocido | |
| Pernil salat | Jamón serrano | |
| Salmó fumat | Salmón ahumado | pescado |
| Salsa de soja | Salsa de soja | soja, gluten |
| Mostassa | Mostaza | mostaza |
| Vinagre | Vinagre | sulfitos |
| Xocolata negra | Chocolate negro | leche, soja |

## Tipos de registro

| id | Català | Castellano | unidad |
|---|---|---|---|
| verdura | Verdura | Verdura | veces |
| fruta | Fruita | Fruta | veces |
| chocolate | Xocolata negra | Chocolate negro | veces |
| dulce | Dolços | Dulces | veces |
| salado | Salats | Salados | veces |
| cerveza_vino_refresco | Cervesa, vi i refrescos | Cerveza, vino y refrescos | veces |
| destilado | Cubates i destil·lats | Cubatas y destilados | veces |
| cardio | Cardio | Cardio | minutos |
| fuerza | Força | Fuerza | si_no |

Descripciones:
- chocolate: «10 g, més del 70 % de cacau» / «10 g, más del 70 % de cacao»
- dulce: «Brioixeria, pastisseria, dolços o galetes» / «Bollería, pastelería, dulces o galletas»
- salado: «Pica-pica, salses, formatge, xips o fregits» / «Picoteo, salsas, queso, chips o fritos»
- cardio: «Per exemple, caminar o vòlei» / «Por ejemplo, caminar o voleibol»
- fuerza: «Per exemple, peses o màquines» / «Por ejemplo, pesas o máquinas»

## Pauta de ejemplo: desayuno y merienda

**Esmorzar / Desayuno**
| Grup / Grupo | Català | Castellano |
|---|---|---|
| Pa i cereals / Pan y cereales | 60 g de pa, o 40 g de cereals no ensucrats, civada, muesli, biscotes o coquetes d'arròs o blat de moro | 60 g de pan, o 40 g de cereales no azucarados, avena, muesli, biscotes o tortitas de arroz o maíz |
| Proteic / Proteico | Alternar: 40 g de pernil cuit, gall dindi o pernil salat; 80 g de salmó fumat; 40 g de formatge semi, 60 g de tendre o 80 g de fresc | Alternar: 40 g de jamón cocido, pavo o jamón serrano; 80 g de salmón ahumado; 40 g de queso semi, 60 g de tierno u 80 g de fresco |
| Greixos / Grasas | 5 g d'oli d'oliva, o 35 g d'alvocat o hummus | 5 g de aceite de oliva, o 35 g de aguacate o hummus |
| Fruita / Fruta | Qualsevol fruita, 120-200 g | Cualquier fruta, 120-200 g |
| Làctic / Lácteo | 200 ml de llet semi o 1 iogurt no ensucrat | 200 ml de leche semi o 1 yogur no azucarado |
| Altres / Otros | Cafè, te o infusió sense sucre | Café, té o infusión sin azúcar |

**Berenar / Merienda**
| Grup / Grupo | Català | Castellano |
|---|---|---|
| Fruita / Fruta | Qualsevol fruita, 120-200 g | Cualquier fruta, 120-200 g |
| Greixos / Grasas | 10 g de fruits secs crus o torrats | 10 g de frutos secos crudos o tostados |

**Consells / Consejos**
- «Tria les versions integrals de pa, arròs i pasta abans que les refinades.» / «Elige las versiones integrales de pan, arroz y pasta antes que las refinadas.»
- «Quan afegeixis formatge semi o curat, redueix la proteïna i el greix d'aquell àpat.» / «Cuando añadas queso semi o curado, reduce la proteína y la grasa de esa comida.»
- «Pots menjar hidrats per sopar; evita combinar-los amb salses pesades o embotits.» / «Puedes comer hidratos para cenar; evita combinarlos con salsas pesadas o embutidos.»
- «Postres: en un àpat fruita i en l'altre iogurt no ensucrat ni grec.» / «Postres: en una comida fruta y en la otra yogur no azucarado ni griego.»
