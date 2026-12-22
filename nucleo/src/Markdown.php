<?php
declare(strict_types=1);

namespace TipoBox;

use League\CommonMark\Environment\Environment;
use League\CommonMark\Extension\CommonMark\CommonMarkCoreExtension;
use League\CommonMark\Extension\CommonMark\Node\Inline\Image;
use League\CommonMark\Extension\GithubFlavoredMarkdownExtension;
use League\CommonMark\MarkdownConverter;
use League\CommonMark\Node\Node;
use League\CommonMark\Renderer\ChildNodeRendererInterface;
use League\CommonMark\Renderer\NodeRendererInterface;
use League\CommonMark\Util\HtmlElement;
use League\CommonMark\Util\RegexHelper;

final class Markdown
{
    private static ?MarkdownConverter $conv = null;

    /** Converte markdown em HTML seguro (HTML cru é escapado, links perigosos bloqueados). */
    public static function html(string $md): string
    {
        if (!self::$conv) {
            $env = new Environment(['html_input' => 'escape', 'allow_unsafe_links' => false]);
            $env->addExtension(new CommonMarkCoreExtension());
            $env->addExtension(new GithubFlavoredMarkdownExtension());
            // Imagens e vídeos do editor: ![alt](url "largura=60")
            $env->addRenderer(Image::class, new MidiaRenderer(), 10);
            self::$conv = new MarkdownConverter($env);
        }
        return (string) self::$conv->convert($md);
    }

    /** Endereço de incorporação (YouTube/Vimeo) ou de arquivo de vídeo; null se não for vídeo. */
    public static function video(string $url): ?array
    {
        if (preg_match('~^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([\w-]{11})~', $url, $m)) {
            return ['iframe', 'https://www.youtube-nocookie.com/embed/' . $m[1]];
        }
        if (preg_match('~^https?://(?:www\.|player\.)?vimeo\.com/(?:video/)?(\d+)~', $url, $m)) {
            return ['iframe', 'https://player.vimeo.com/video/' . $m[1]];
        }
        if (preg_match('~^(?:https?://|/)[^\s"<>]+\.(?:mp4|webm)(?:[?#].*)?$~i', $url)) {
            return ['video', $url];
        }
        return null;
    }
}

/** @internal */
final class MidiaRenderer implements NodeRendererInterface
{
    public function render(Node $node, ChildNodeRendererInterface $childRenderer): \Stringable
    {
        Image::assertInstanceOf($node);
        $url = $node->getUrl();
        $titulo = (string) $node->getTitle();
        $alt = trim(strip_tags(preg_replace('/<[^>]*alt="([^"]*)"[^>]*>/', '$1', $childRenderer->renderNodes($node->children())) ?? ''));
        $largura = preg_match('/^largura=(\d{1,3})$/', $titulo, $m) ? max(10, min(100, (int) $m[1])) : null;
        $estilo = $largura && $largura < 100 ? 'width:' . $largura . '%' : null;

        if ($v = Markdown::video($url)) {
            [$tipo, $src] = $v;
            $interno = $tipo === 'iframe'
                ? new HtmlElement('iframe', ['src' => $src, 'title' => $alt ?: 'Vídeo', 'loading' => 'lazy', 'allowfullscreen' => true,
                    'allow' => 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen', 'referrerpolicy' => 'strict-origin-when-cross-origin'], '')
                : new HtmlElement('video', ['src' => $src, 'controls' => true, 'preload' => 'metadata', 'playsinline' => true, 'aria-label' => $alt ?: 'Vídeo'], '');
            return new HtmlElement('span', array_filter(['class' => 'midia-video', 'style' => $estilo]), $interno);
        }

        if (RegexHelper::isLinkPotentiallyUnsafe($url)) {
            $url = '';
        }
        $attrs = ['src' => $url, 'alt' => $alt, 'loading' => 'lazy'];
        if ($estilo) {
            $attrs['style'] = $estilo;
            $attrs['class'] = 'redimensionada';
        } elseif ($titulo !== '' && !$largura) {
            $attrs['title'] = $titulo;
        }
        return new HtmlElement('img', $attrs, '', true);
    }
}
