$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
try {
    $pedido = [Console]::In.ReadToEnd() | ConvertFrom-Json
    Add-Type -AssemblyName System.Drawing
    $impresoras = @([Drawing.Printing.PrinterSettings]::InstalledPrinters)
    if ($pedido.operacion -eq 'listar') {
        ConvertTo-Json -Compress -InputObject @{ impresoras = $impresoras }
        exit 0
    }
    if ($pedido.impresora -cnotin $impresoras) { throw 'La impresora seleccionada ya no está instalada.' }

    Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class TalonarioWindows {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Documento {
        public int Size;
        public string Name;
        public string Output;
        public string Type;
        public int Flags;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct BitmapHeader {
        public int Size, Width, Height;
        public ushort Planes, Bits;
        public int Compression, ImageSize, XPels, YPels, Colors, Important;
    }

    [DllImport("winspool.drv", CharSet = CharSet.Unicode)]
    static extern bool OpenPrinter(string nombre, out IntPtr impresora, IntPtr defaults);
    [DllImport("winspool.drv")]
    static extern bool ClosePrinter(IntPtr impresora);
    [DllImport("winspool.drv", CharSet = CharSet.Unicode)]
    static extern int DocumentProperties(IntPtr ventana, IntPtr impresora, string nombre, IntPtr salida, IntPtr entrada, int flags);
    [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr CreateDC(string controlador, string nombre, string salida, IntPtr modo);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern int GetDeviceCaps(IntPtr dc, int indice);
    [DllImport("gdi32.dll", CharSet = CharSet.Unicode)] static extern int StartDoc(IntPtr dc, ref Documento doc);
    [DllImport("gdi32.dll")] static extern int StartPage(IntPtr dc);
    [DllImport("gdi32.dll")] static extern int EndPage(IntPtr dc);
    [DllImport("gdi32.dll")] static extern int EndDoc(IntPtr dc);
    [DllImport("gdi32.dll")] static extern int AbortDoc(IntPtr dc);
    [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr dc, int modo);
    [DllImport("gdi32.dll")]
    static extern int StretchDIBits(IntPtr dc, int x, int y, int ancho, int alto, int sx, int sy, int sw, int sh,
        IntPtr pixeles, ref BitmapHeader encabezado, uint colores, uint operacion);

    static int Puntos(double mm, int dpi) { return (int)Math.Round(mm * dpi / 25.4); }

    static void VerificarTinta(BitmapData pixeles, int ancho, int franja, int ox, int oy, int utilAncho, int utilAlto) {
        var fila = new byte[pixeles.Stride];
        bool tieneContenido = false;
        for (int y = 0; y < pixeles.Height; y++) {
            Marshal.Copy(IntPtr.Add(pixeles.Scan0, y * fila.Length), fila, 0, fila.Length);
            for (int x = 0; x < pixeles.Width; x++) {
                int color = x * 4;
                if (fila[color] >= 250 && fila[color + 1] >= 250 && fila[color + 2] >= 250) continue;
                tieneContenido = true;
                int px = x * ancho / pixeles.Width;
                int py = y * franja / pixeles.Height;
                if (px < ox || py < oy || px >= ox + utilAncho || py >= oy + utilAlto)
                    throw new InvalidOperationException("Los márgenes físicos de esta impresora recortarían la factura.");
            }
        }
        if (!tieneContenido) throw new InvalidOperationException("La página quedó en blanco.");
    }

    public static int Enviar(string nombre, string contenido, bool comprobar, string salidaPrueba, int copias) {
        if (copias < 1 || copias > 99) throw new ArgumentOutOfRangeException("copias");
        IntPtr impresora;
        if (!OpenPrinter(nombre, out impresora, IntPtr.Zero)) throw new InvalidOperationException("Windows no pudo abrir la impresora.");
        IntPtr entrada = IntPtr.Zero, modo = IntPtr.Zero, dc = IntPtr.Zero;
        bool iniciado = false;
        try {
            int bytes = DocumentProperties(IntPtr.Zero, impresora, nombre, IntPtr.Zero, IntPtr.Zero, 0);
            if (bytes < 220 || bytes > 65536) throw new InvalidOperationException("No se pudo leer el formato del controlador.");
            entrada = Marshal.AllocHGlobal(bytes);
            modo = Marshal.AllocHGlobal(bytes);
            if (DocumentProperties(IntPtr.Zero, impresora, nombre, entrada, IntPtr.Zero, 2) != 1)
                throw new InvalidOperationException("Windows no devolvió las preferencias de impresión.");
            // DEVMODEW. Selección A4 vertical, una copia, escala 100 %, sin dúplex ni tamaño personalizado.
            int campos = Marshal.ReadInt32(entrada, 72);
            campos = (campos | 0x1113) & ~0x1000c;
            Marshal.WriteInt32(entrada, 72, campos);
            Marshal.WriteInt16(entrada, 76, 1);
            Marshal.WriteInt16(entrada, 78, 9);
            Marshal.WriteInt16(entrada, 84, 100);
            Marshal.WriteInt16(entrada, 86, 1);
            Marshal.WriteInt16(entrada, 94, 1);
            if (DocumentProperties(IntPtr.Zero, impresora, nombre, modo, entrada, 10) != 1)
                throw new InvalidOperationException("La impresora rechazó A4 vertical.");
            dc = CreateDC("WINSPOOL", nombre, null, modo);
            if (dc == IntPtr.Zero) throw new InvalidOperationException("Windows no pudo preparar el trabajo.");
            int rx = GetDeviceCaps(dc, 88), ry = GetDeviceCaps(dc, 90);
            int ox = GetDeviceCaps(dc, 112), oy = GetDeviceCaps(dc, 113);
            int ancho = GetDeviceCaps(dc, 110), alto = GetDeviceCaps(dc, 111);
            if (rx < 72 || ry < 72 || Math.Abs(ancho * 25.4 / rx - 210) > 0.6 ||
                Math.Abs(alto * 25.4 / ry - 297) > 0.6 ||
                Marshal.ReadInt16(modo, 76) != 1)
                throw new InvalidOperationException("El controlador sustituyó A4 vertical. No se envió la factura.");
            if (comprobar) return 0;

            int franja = Puntos(126, ry);
            using (var stream = new MemoryStream(Convert.FromBase64String(contenido)))
            using (var original = new Bitmap(stream)) {
                if (original.Width != 2480 || original.Height != 1488)
                    throw new InvalidOperationException("La imagen no conserva la escala del talonario.");
                using (var imagen = original.Clone(new Rectangle(0, 0, original.Width, original.Height), PixelFormat.Format32bppRgb)) {
                    var pixeles = imagen.LockBits(new Rectangle(0, 0, imagen.Width, imagen.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
                    try {
                        if (pixeles.Stride != imagen.Width * 4) throw new InvalidOperationException("Formato de imagen no compatible.");
                        VerificarTinta(pixeles, ancho, franja, ox, oy, GetDeviceCaps(dc, 8), GetDeviceCaps(dc, 10));
                        var cabecera = new BitmapHeader { Size = 40, Width = imagen.Width, Height = -imagen.Height, Planes = 1, Bits = 32 };
                        var doc = new Documento { Size = Marshal.SizeOf(typeof(Documento)), Name = "zamorApp - Factura en talonario", Output = salidaPrueba };
                        int trabajo = StartDoc(dc, ref doc);
                        if (trabajo <= 0) throw new InvalidOperationException("Windows no aceptó el trabajo de impresión.");
                        iniciado = true;
                        // Una página por hoja dentro del mismo trabajo. El controlador recibe una sola copia.
                        for (int hoja = 0; hoja < copias; hoja++) {
                            if (StartPage(dc) <= 0 || GetDeviceCaps(dc, 110) != ancho || GetDeviceCaps(dc, 111) != alto)
                                throw new InvalidOperationException("El controlador cambió el formato. Revisa la cola antes de reintentar.");
                            SetStretchBltMode(dc, 4);
                            int lineas = StretchDIBits(dc, -ox, -oy, ancho, franja, 0, 0, imagen.Width, imagen.Height, pixeles.Scan0, ref cabecera, 0, 0x00CC0020);
                            if (lineas <= 0 || EndPage(dc) <= 0)
                                throw new InvalidOperationException("Una hoja no terminó de prepararse. Revisa la cola antes de reintentar.");
                        }
                        if (EndDoc(dc) <= 0)
                            throw new InvalidOperationException("Windows no confirmó el envío. Revisa la cola antes de volver a imprimir.");
                        iniciado = false;
                        return trabajo;
                    } finally { imagen.UnlockBits(pixeles); }
                }
            }
        } finally {
            if (iniciado) AbortDoc(dc);
            if (dc != IntPtr.Zero) DeleteDC(dc);
            if (modo != IntPtr.Zero) Marshal.FreeHGlobal(modo);
            if (entrada != IntPtr.Zero) Marshal.FreeHGlobal(entrada);
            ClosePrinter(impresora);
        }
    }
}
'@
    if ($pedido.operacion -eq 'imprimir') {
        $trabajo = [TalonarioWindows]::Enviar($pedido.impresora, $pedido.imagen, $false, $null, $pedido.copias)
        ConvertTo-Json -Compress -InputObject @{ trabajo = $trabajo }
    } elseif ($pedido.operacion -eq 'comprobar') {
        [void][TalonarioWindows]::Enviar($pedido.impresora, $null, $true, $null, 1)
        '{"ok":true}'
    } else { throw 'Operación de impresión desconocida.' }
} catch {
    $mensaje = $_.Exception
    while ($mensaje.InnerException) { $mensaje = $mensaje.InnerException }
    ConvertTo-Json -Compress -InputObject @{ error = $mensaje.Message }
    exit 1
}
