// Paradas habituales y recorrido de regreso (una parada con r:true es de regreso)
const PARADAS_IDA = ['Parque Birrisito', 'Arriba del Super Liang (Birrisito)', 'Frente a Talleres (salida de Calle Vieja)', 'Vivero El Río (por el antiguo salón)', 'Diagonal Super Hermanos (opción)', 'Super Loma Linda, Paraíso (opción)', 'Frente al Conti', 'Los Manzanos (antiguo Gallos Ticos)', 'Estadio Paraíso', 'Palí de Llanos', 'Super 81', 'Restaurante Nila', 'Frente Restaurante Hua Xin (Caballo Blanco)', 'Frente Cerámica La Española'];
const PARADAS_REGRESO = ['Restaurante Hua Xin', '50 m este de La Hidalguía', 'Restaurante Nila', 'Frente Vivero Ortyflor', 'PrestaFull', 'Frente al Estadio', 'La Deleite Paraíso (entrada al Boulevard)', 'Continental', 'Parque de Paraíso', 'Super Hermanos', 'Después del túnel de Paraíso', 'Calle Vieja', 'Arriba del Super Liang (Birrisito)', 'Parque de Birrisito'];
const paradasHabituales = () => [...PARADAS_IDA.map(nombre => ({ id: uid(), nombre })), ...PARADAS_REGRESO.map(nombre => ({ id: uid(), nombre, r: true }))];
const deIda = e => e.paradas.filter(p => !p.r);
const deRegreso = e => e.paradas.filter(p => p.r);
on('habituales', () => {
  const e = ev(), ya = new Set(e.paradas.map(p => !!p.r + p.nombre));
  e.paradas.push(...paradasHabituales().filter(p => !ya.has(!!p.r + p.nombre)));
  cambio('Cargó las paradas habituales');
});
