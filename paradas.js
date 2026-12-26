// Paradas habituales y recorrido de regreso (una parada con r:true es de regreso)
const PARADAS_IDA = ['Parque Birrisito', 'Arriba del Super Liang (Birrisito)', 'Frente a Talleres (salida de Calle Vieja)', 'Vivero El Río (por el antiguo salón)', 'Diagonal Super Hermanos (opción)', 'Super Loma Linda, Paraíso (opción)', 'Frente al Conti', 'Los Manzanos (antiguo Gallos Ticos)', 'Estadio Paraíso', 'Palí de Llanos', 'Super 81', 'Restaurante Nila', 'Frente Restaurante Hua Xin (Caballo Blanco)', 'Frente Cerámica La Española'];
const PARADAS_REGRESO = ['Restaurante Hua Xin', '50 m este de La Hidalguía', 'Restaurante Nila', 'Frente Vivero Ortyflor', 'PrestaFull', 'Frente al Estadio', 'La Deleite Paraíso (entrada al Boulevard)', 'Continental', 'Parque de Paraíso', 'Super Hermanos', 'Después del túnel de Paraíso', 'Calle Vieja', 'Arriba del Super Liang (Birrisito)', 'Parque de Birrisito'];
// Ubicaciones de las paradas habituales; 'r:' es un punto distinto para el regreso
const PUNTOS = {
  'Parque Birrisito': [9.84835, -83.84506], 'Parque de Birrisito': [9.84835, -83.84506],
  'Diagonal Super Hermanos (opción)': [9.84235, -83.86421], 'Super Hermanos': [9.84235, -83.86421],
  'Frente al Conti': [9.83955, -83.87136], 'Continental': [9.83955, -83.87136],
  'Los Manzanos (antiguo Gallos Ticos)': [9.84087, -83.87578],
  'Estadio Paraíso': [9.84149, -83.87871], 'Frente al Estadio': [9.84149, -83.87871],
  'Palí de Llanos': [9.84337, -83.88373], 'Super 81': [9.84718, -83.89373],
  'Restaurante Nila': [9.84842, -83.89641],
  'Frente Restaurante Hua Xin (Caballo Blanco)': [9.85181, -83.9002], 'Restaurante Hua Xin': [9.85163, -83.90047],
  'Frente Cerámica La Española': [9.85348, -83.90222],
  '50 m este de La Hidalguía': [9.85058, -83.89924], 'Frente Vivero Ortyflor': [9.84667, -83.89245],
  'Parque de Paraíso': [9.83875, -83.86607],
  'Arriba del Super Liang (Birrisito)': [9.846469, -83.850636],
  'Frente a Talleres (salida de Calle Vieja)': [9.844969, -83.856532],
  'Vivero El Río (por el antiguo salón)': [9.845142, -83.866282],
  'Super Loma Linda, Paraíso (opción)': [9.840276, -83.867317],
  'PrestaFull': [9.843223, -83.883531],
  'La Deleite Paraíso (entrada al Boulevard)': [9.840614, -83.877327],
  'Después del túnel de Paraíso': [9.845102, -83.866006],
  'Calle Vieja': [9.84492, -83.856193],
  'r:Arriba del Super Liang (Birrisito)': [9.84645, -83.850591],
};
const conPunto = p => {
  const x = (p.r && PUNTOS['r:' + p.nombre]) || PUNTOS[p.nombre];
  if (x && !Number.isFinite(p.lat)) [p.lat, p.lng] = x;
  return p;
};
const paradasHabituales = () => [...PARADAS_IDA.map(nombre => ({ id: uid(), nombre })), ...PARADAS_REGRESO.map(nombre => ({ id: uid(), nombre, r: true }))].map(conPunto);
const deIda = e => e.paradas.filter(p => !p.r);
const deRegreso = e => e.paradas.filter(p => p.r);
on('habituales', () => {
  const e = ev(), ya = new Set(e.paradas.map(p => !!p.r + p.nombre));
  e.paradas.push(...paradasHabituales().filter(p => !ya.has(!!p.r + p.nombre)));
  e.paradas.forEach(conPunto);
  cambio('Cargó las paradas habituales');
});
