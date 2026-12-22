<?php
declare(strict_types=1);

namespace TipoBox;

use TipoBox\Entidade\Midia;

final class Uploads
{
    private const MAX_BYTES = 8 * 1024 * 1024;
    private const MAX_VIDEO = 64 * 1024 * 1024;
    private const VIDEOS = ['video/mp4' => 'mp4', 'video/webm' => 'webm'];
    private const MIMES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'image/avif' => 'avif',
    ];

    public static function receber(array $arquivo): Midia
    {
        $erro = $arquivo['error'] ?? UPLOAD_ERR_NO_FILE;
        if ($erro === UPLOAD_ERR_INI_SIZE || $erro === UPLOAD_ERR_FORM_SIZE) {
            throw new ErroHttp(413, 'Arquivo maior que o limite da hospedagem (' . ini_get('upload_max_filesize') . ').');
        }
        if ($erro !== UPLOAD_ERR_OK) {
            throw new ErroHttp(400, 'Falha no envio do arquivo.');
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($arquivo['tmp_name']) ?: '';
        $video = isset(self::VIDEOS[$mime]);
        $ext = self::MIMES[$mime] ?? self::VIDEOS[$mime] ?? null;
        if (!$ext) {
            throw new ErroHttp(415, 'Envie uma imagem (JPG, PNG, WEBP, GIF, AVIF) ou um vídeo MP4/WEBM.');
        }
        if ($arquivo['size'] > ($video ? self::MAX_VIDEO : self::MAX_BYTES)) {
            throw new ErroHttp(413, $video ? 'Vídeo maior que 64 MB. Para vídeos grandes, use um link do YouTube ou Vimeo.' : 'Imagem maior que 8 MB.');
        }
        $dim = $video ? [null, null] : (@getimagesize($arquivo['tmp_name']) ?: [null, null]);

        $pasta = date('Y/m');
        $destDir = TB_RAIZ . '/uploads/' . $pasta;
        if (!is_dir($destDir) && !mkdir($destDir, 0755, true) && !is_dir($destDir)) {
            throw new ErroHttp(500, 'Não foi possível criar a pasta de uploads.');
        }
        self::protegerPasta();
        $nome = bin2hex(random_bytes(12)) . '.' . $ext;
        if (!move_uploaded_file($arquivo['tmp_name'], $destDir . '/' . $nome)) {
            throw new ErroHttp(500, 'Não foi possível salvar o arquivo.');
        }

        $m = new Midia();
        $m->arquivo = $pasta . '/' . $nome;
        $m->nomeOriginal = mb_substr(basename((string) $arquivo['name']), 0, 255);
        $m->mime = $mime;
        $m->tamanho = (int) $arquivo['size'];
        $m->largura = $dim[0] ?: null;
        $m->altura = $dim[1] ?: null;
        Db::em()->persist($m);
        Db::em()->flush();
        return $m;
    }

    /** Impede que qualquer script enviado seja executado dentro de uploads/. */
    public static function protegerPasta(): void
    {
        $ht = TB_RAIZ . '/uploads/.htaccess';
        if (!is_file($ht)) {
            file_put_contents($ht, "Options -Indexes\n<FilesMatch \"\\.(php[0-9]?|phtml|phar|pl|py|cgi|sh)$\">\n  Require all denied\n</FilesMatch>\n<IfModule mod_php.c>\n  php_flag engine off\n</IfModule>\n");
        }
    }
}
