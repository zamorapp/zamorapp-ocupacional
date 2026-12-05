import assert from 'node:assert/strict';
import {test} from 'node:test';
import {franjaTalonario as f,altoDisponible,transferenciasTalonario,medirTalonario,ajustarMargenTalonario,condicionesTransferencia,destacarCondicionBCV} from '../../src/lib/talonario.ts';
test('respeta las franjas preimpresas y un desplazamiento hacia abajo',()=>{
 assert.equal(f.arriba,33);assert.equal(146-f.abajo,30);assert.equal(altoDisponible(0),83);
 for(const ajuste of [-2,0,6]) assert.equal(altoDisponible(ajuste)+f.arriba+ajuste,f.abajo);
});
test('separación de titular, transferencias y otros medios',()=>{
 const {titular,bancos}=transferenciasTalonario('Titular ficticio · ID 123\r\nBanco de Venezuela, cuenta DEMO-A\nBanesco, cuenta DEMO-B\nPago móvil (Banco de Venezuela) DEMO-C\nZelle DEMO-D');
 assert.deepEqual(titular,['Titular ficticio · ID 123']);assert.deepEqual(bancos,['Banco de Venezuela, cuenta DEMO-A','Banesco, cuenta DEMO-B']);assert.deepEqual(transferenciasTalonario(''),{titular:[],bancos:[]});
});
test('mide de nuevo al compactar y detecta desbordes laterales',()=>{
 function sim(h1,h2,w=200){return {dataset:{},get scrollHeight(){return this.dataset.compacto==='1'?h2:h1},scrollWidth:w,clientWidth:200}}
 assert.deepEqual(medirTalonario(sim(120,110),86),{compacto:false,desborde:false});
 assert.deepEqual(medirTalonario(sim(400,300),86),{compacto:true,desborde:false});
 assert.equal(medirTalonario(sim(400,380),86).desborde,true);assert.equal(medirTalonario(sim(120,110,219),86).desborde,true);
});

test('una corrección anterior no invade el membrete ni el borde físico',()=>{
 assert.equal(ajustarMargenTalonario('arriba',-20),-2);assert.equal(ajustarMargenTalonario('izquierda',-20),-5);
 assert.equal(ajustarMargenTalonario('arriba',NaN),0);
});
test('preserva las condiciones y retenciones al quitar medios alternativos',()=>{
 assert.equal(condicionesTransferencia('Tasa oficial. Se acepta Binance Pay, pago móvil o transferencia bancaria. Envíe el comprobante.'),'Tasa oficial. Envíe el comprobante.');
});

test('solo resalta la cláusula estándar de la tasa al emitir el pago',()=>{
 const original='Abono recibido. Los pagos en bolívares se calculan a la tasa oficial del Banco Central de Venezuela (BCV) vigente el día del pago. Si aplica retención, envíe el comprobante.';
 const c=destacarCondicionBCV(original);
 assert.equal(c.antes,'Abono recibido. ');assert.match(c.frase,/el día en que se emite el pago/);assert.equal(c.despues,' Si aplica retención, envíe el comprobante.');
 for(const especial of ['', 'Los pagos se realizan a la tasa oficial del Banco Central de Venezuela vigente el día de emisión de la factura.'])assert.deepEqual(destacarCondicionBCV(especial),{antes:especial,frase:'',despues:''});
});
