#!/usr/bin/env python3
"""Dynamic public-site publishing checks; standard library only.

Run locally/CI without network. --host performs an explicit read-only audit of
sitemap pages and discovery files; never requests protected routes or submits.
Legacy findings in publication-baseline.json stay visible as WARNING. New
regressions are ERROR. --audit records defects without a failing exit code.
"""
import argparse
from datetime import date
from collections import Counter, defaultdict, deque
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urljoin, urlsplit, quote
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import xml.etree.ElementTree as ET
from robots_policy import parse_robots, rules_for, allowed

ORIGIN = 'https://represent.au'
SEARCH = ('OAI-SearchBot','ChatGPT-User','Claude-SearchBot','Claude-User','PerplexityBot','Perplexity-User')
BOTS = ('Googlebot','Bingbot',*SEARCH,'Google-Extended','GPTBot','ClaudeBot')
PRIVATE = ('api','functions','_routing','admin','private','internal','app','portal','account','dashboard','auth','login','oauth','.git','.env')
CALCULATORS = ('wale-calculator','calculator','smsf-commercial-property-calculator','yield-value','rental-reversion','acquisition-yield','vacancy-vs-rent-reduction','lease-vs-buy','rent-review','occupancy-cost','renewal-vs-relocation','effective-rent')


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source=source;self.meta=defaultdict(list);self.canonicals=[];self.ids=set();self.links=[];self.resources=set();self.nodes=[];self.json_errors=[];self.title='';self.h1=[];self.lang='';self.fields=[];self.labels=set();self.scripts=[]
        self.skip=0;self.in_title=False;self.in_h1=False;self.link=None;self.h1text=[];self.body=[];self.headings=[];self.heading=None
        self.feed(source);self.close()
        for raw in re.findall(r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',source,re.S|re.I):
            try:
                obj=json.loads(raw)
                nodes=obj.get('@graph',[obj]) if isinstance(obj,dict) else obj
                if not isinstance(nodes,list)or not all(isinstance(n,dict)for n in nodes):raise ValueError('JSON-LD nodes must be objects')
                self.nodes.extend(nodes)
            except (ValueError,TypeError) as e:self.json_errors.append(str(e))
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag in ('script','style'): self.skip+=1
        if a.get('id'):self.ids.add(a['id'])
        if tag=='html':self.lang=a.get('lang','')
        if tag=='title':self.in_title=True
        if tag=='h1':self.in_h1=True;self.h1text=[]
        if tag in ('h1','h2','h3'):self.headings.append(tag)
        if tag=='meta':self.meta[a.get('name',a.get('property','')).lower()].append(a.get('content',''))
        if tag=='link'and'canonical'in a.get('rel','').split():self.canonicals.append(a.get('href'))
        if tag=='a'and a.get('href')is not None:self.link={'href':a['href'],'text':[],'rel':a.get('rel',''),'class':a.get('class','')}
        if tag=='label'and a.get('for'):self.labels.add(a['for'])
        if tag in ('input','textarea','select'):self.fields.append(a)
        if tag=='script':self.scripts.append(a)
        if tag in ('img','script','source')and a.get('src'):self.resources.add(a['src'])
        if tag in ('img','source')and a.get('srcset'):
            self.resources.update(x.strip().split()[0]for x in a['srcset'].split(',')if x.strip())
        if tag=='link'and set(a.get('rel','').split())&{'stylesheet','preload','icon','apple-touch-icon'}and a.get('href'):self.resources.add(a['href'])
    def handle_startendtag(self,tag,attrs):self.handle_starttag(tag,attrs)
    def handle_endtag(self,tag):
        if tag in ('script','style'):self.skip=max(0,self.skip-1)
        if tag=='title':self.in_title=False
        if tag=='h1'and self.in_h1:self.h1.append(' '.join(' '.join(self.h1text).split()));self.in_h1=False
        if tag=='a'and self.link is not None:
            self.link['text']=' '.join(' '.join(self.link['text']).split());self.links.append(self.link);self.link=None
    def handle_data(self,data):
        if self.skip:return
        self.body.append(data)
        if self.in_title:self.title+=data
        if self.in_h1:self.h1text.append(data)
        if self.link is not None:self.link['text'].append(data)
    def val(self,key):return self.meta.get(key,[''])[0]
    @property
    def noindex(self):return any(x.strip().lower()in('noindex','none')for s in self.meta['robots']for x in s.split(','))


def cloudflare_html(source):
    """Decode the documented public email-obfuscation wrapper for graph checks."""
    def email(match):
        try:
            data=bytes.fromhex(match[1])
            value=bytes(v ^ data[0] for v in data[1:]).decode('utf-8')
            return '<a href="mailto:'+value+'">'+value+'</a>'
        except (ValueError,IndexError,UnicodeError):
            return match[0]
    return re.sub(r'<a href="/cdn-cgi/l/email-protection#[^"]+"><span class="__cf_email__" data-cfemail="([^"]+)">.*?</span></a>',email,source)


def clean_path(path):
    path=unquote(path)
    if path.endswith('.html'):path=path[:-5]
    if path in ('','/','/index'):return '/'
    return path.rstrip('/')


def inventory(root, texts=None):
    pages={}
    for f in sorted(root.glob('*.html')):
        path='/'if f.stem=='index'else'/'+f.stem
        pages[path]=Page(texts.get(path,f.read_text())if texts else f.read_text())
    return pages


def check(root, host=None):
    root=Path(root);pages=inventory(root);issues=[];metrics={};live={}
    baseline_path=root/'scripts/publication-baseline.json'
    baseline=json.loads(baseline_path.read_text())if baseline_path.exists()else{}
    exceptions=baseline.get('legacy',{})
    def finding(code,path,message,level='ERROR'):
        key=code+' '+path+' | '+message
        if key in exceptions:level='WARNING';message+=' Legacy review: '+exceptions[key]
        issues.append({'level':level,'code':code,'path':path,'message':message})
    sitemap=(root/'sitemap.xml').read_text();llms=(root/'llms.txt').read_text();rob=(root/'robots.txt').read_text()
    try:urls=[x.text for x in ET.fromstring(sitemap).findall('.//{*}loc')]
    except ET.ParseError as e:finding('SITEMAP_XML','/sitemap.xml',str(e));urls=[]
    if host:
        def fetch(path):
            # Only known public sitemap URLs and public discovery text files.
            try:
                with urlopen(Request(host.rstrip('/')+path,headers={'User-Agent':'Represent-Commercial-Publishing-QA/1.0'}),timeout=30)as r:return path,{'status':r.status,'url':r.url,'headers':dict((k.lower(),v)for k,v in r.headers.items()),'body':r.read().decode()}
            except HTTPError as e:return path,{'status':e.code,'url':e.url,'headers':{},'body':''}
            except OSError as e:return path,{'status':0,'url':'','headers':{},'body':'','error':str(e)}
        paths=list(dict.fromkeys([urlsplit(u).path for u in urls]+['/robots.txt','/sitemap.xml','/llms.txt']))
        with ThreadPoolExecutor(max_workers=6)as pool:live=dict(pool.map(fetch,paths))
        for path,r in live.items():
            if r['status']!=200:finding('HTTP_STATUS',path,str(r['status']))
            if path in pages and r['status']==200:
                pages[path]=Page(cloudflare_html(r['body']))
                if 'noindex'in r['headers'].get('x-robots-tag','').lower()and host==ORIGIN:finding('HEADER_NOINDEX',path,'Production header noindex')
                expected=host.rstrip('/')+path
                if r['url']!=expected:finding('HTTP_REDIRECT',path,'Unexpected redirect to '+r['url'])
        rob=live.get('/robots.txt',{}).get('body',rob);llms=live.get('/llms.txt',{}).get('body',llms)
        sitemap=live.get('/sitemap.xml',{}).get('body',sitemap)
        try:urls=[x.text for x in ET.fromstring(sitemap).findall('.//{*}loc')]
        except ET.ParseError:finding('SERVED_SITEMAP_XML','/sitemap.xml','Invalid served sitemap')
    paths=[clean_path(urlsplit(u).path)for u in urls];approved=set(paths)
    counts=Counter(urls);titles=defaultdict(list);incoming=defaultdict(set);graph=defaultdict(set);broken=[];fragments=[];campaign_links=[];redirect_links=[];noindex_links=[]
    redirects={}
    for l in (root/'_redirects').read_text().splitlines():
        a=l.split()
        if len(a)>=3 and not l.lstrip().startswith('#'):redirects[a[0]]=a[1]
    listed=Counter(re.findall(r'\]\((https://represent\.au[^)\s]*)\)',llms))
    groups=parse_robots(rob)
    tool_paths={clean_path(urlsplit(urljoin(ORIGIN,link['href'])).path)for link in pages.get('/tools',Page('')).links if 'tool-card'in link.get('class','').split()}
    calculator_pages={p for p in approved if p in pages and (re.search(r'\bcalculator\b',pages[p].title,re.I)or p in tool_paths)}
    for path in baseline.get('protected_noindex',[]):
        if path not in pages or not pages[path].noindex:finding('EXCLUDED_INDEXING_CHANGED',path,'Approved noindex control changed')
    for u,n in counts.items():
        if n!=1:finding('SITEMAP_DUPLICATE',u,f'{n} entries')
    campaign=set(baseline.get('campaigns',['/buy-business-premises','/buy-business-premises-brisbane','/brisbane-tenant-representation','/commercial-property-buyers-agent','/industrial-shed-buyers-agent','/smsf-owner-occupier-buyers-agent','/commercial-property-leasing-vacancy','/referrals-agents']))
    guides={p for p,x in pages.items()if any(n.get('@type')in('Article','BlogPosting')for n in x.nodes)}
    for path in paths:
        p=pages.get(path);u=ORIGIN+quote(path,safe='/-')
        if not p:finding('SITEMAP_MISSING',path,'No local HTML');continue
        if p.canonicals!=[u]:finding('CANONICAL',path,'Expected exactly one production self-canonical '+u)
        if p.noindex:finding('SITEMAP_NOINDEX',path,'Noindex page in sitemap')
        if not p.title.strip():finding('TITLE_MISSING',path,'Missing title')
        titles[p.title.strip()].append(path)
        if len(p.h1)!=1:finding('H1',path,f'{len(p.h1)} initial HTML H1s')
        if not p.val('description'):finding('DESCRIPTION',path,'Missing description')
        if not p.lang.lower().startswith('en'):finding('LANG',path,'Expected English language')
        if listed[u]==0:finding('LLMS_MISSING',path,'No canonical llms inventory entry')
        if not p.nodes:finding('SCHEMA_MISSING',path,'No JSON-LD')
        if p.json_errors:finding('SCHEMA_PARSE',path,'; '.join(p.json_errors))
        seen_nodes=set()
        for n in p.nodes:
            if isinstance(n,dict)and n.get('@id'):
                key=json.dumps(n,sort_keys=True)
                if key in seen_nodes:finding('SCHEMA_DUPLICATE',path,n['@id']+' repeats an identical node')
                seen_nodes.add(key)
        types={n.get('@type')if isinstance(n.get('@type'),str)else''for n in p.nodes if isinstance(n,dict)}
        for node in p.nodes:
            if node.get('@type')=='Article':
                for field,identifier in [('author','https://represent.au/#nick'),('publisher','https://represent.au/#organisation')]:
                    value=node.get(field,{})
                    if not isinstance(value,dict)or value.get('@id')!=identifier:finding('ARTICLE_IDENTITY',path,field+' must reference '+identifier)
                missing=[field for field in ('datePublished','dateModified')if not node.get(field)]
                if missing:finding('ARTICLE_DATES',path,'Missing '+', '.join(missing)+'; verify genuine dates, never invent them')
                for field in ('datePublished','dateModified'):
                    if node.get(field):
                        try:date.fromisoformat(node[field][:10])
                        except (ValueError,TypeError):finding('ARTICLE_DATE_FORMAT',path,field+' must use an accurate ISO date')
            if not isinstance(node,dict):finding('SCHEMA_NODE',path,'JSON-LD nodes must be objects');continue
            for key in ('url','mainEntityOfPage'):
                value=node.get(key)
                if isinstance(value,str)and ('pages.dev'in value or 'localhost'in value):finding('SCHEMA_PREVIEW',path,key+' contains preview or local domain')
            if node.get('@type')=='WebApplication':
                if node.get('@id')!=u+'#application' or node.get('url')!=u:finding('APPLICATION_ID',path,'Application must reference the canonical page')
                if node.get('publisher',{}).get('@id')!='https://represent.au/#organisation':finding('APPLICATION_PUBLISHER',path,'Application must reference the existing publisher')
                if not node.get('name')or not node.get('description'):finding('APPLICATION_CONTENT',path,'Application name and description required')
        if path in calculator_pages and not {'WebPage','WebApplication','BreadcrumbList'}<=types:
            finding('CALCULATOR_SCHEMA',path,'Require visible-content-supported WebPage, WebApplication and BreadcrumbList')
        for bot in SEARCH:
            rr=rules_for(groups,bot)
            if not allowed(rr,quote(path,safe='/')):finding('SEARCH_DENIED',path,bot+' canonical denied')
            if allowed(rr,quote(path,safe='/')+'?qa=1'):finding('SEARCH_QUERY',path,bot+' permits query variant')
        for asset in p.resources:
            t=urlsplit(urljoin(u,asset))
            if t.netloc!='represent.au':continue
            if re.fullmatch(r'/cdn-cgi/scripts/[0-9a-f]+/cloudflare-static/email-decode\.min\.js',t.path):
                finding('PLATFORM_EMAIL_ASSET',path,t.path+' is Cloudflare-injected; source asset inventory is unchanged','INFORMATION');continue
            if not(root/unquote(t.path).lstrip('/')).exists():finding('ASSET_MISSING',path,t.path)
            if not all(allowed(rules_for(groups,b),t.path)for b in SEARCH):finding('SEARCH_ASSET',path,t.path,'WARNING')
        for n in p.nodes:
            if not isinstance(n,dict):continue
            typ=n.get('@type')
            if typ in ('RealEstateAgent','Organization','Organisation')and n.get('@id')!='https://represent.au/#organisation':finding('ENTITY_ID',path,'Business identity ID differs')
            if n.get('@id')=='https://represent.au/#organisation':
                if n.get('name')!='Represent Commercial':finding('ENTITY_NAME',path,'Business name differs')
                phone=re.sub(r'\D','',n.get('telephone',''))
                if phone and phone!='61401825999':finding('ENTITY_PHONE',path,'Public phone differs')
            if typ=='Person'and n.get('@id')!='https://represent.au/#nick':finding('PERSON_ID',path,'Nick identity ID differs')
    app_names=defaultdict(list)
    for path in paths:
        for n in pages.get(path,Page('')).nodes:
            if isinstance(n,dict)and n.get('@type')=='WebApplication':app_names[n.get('name','')].append(path)
    for name,pp in app_names.items():
        if len(pp)>1:
            for path in pp:finding('APPLICATION_DUPLICATE',path,name)
    for title,pp in titles.items():
        if title and len(pp)>1:
            for path in pp:finding('TITLE_DUPLICATE',path,title)
    for path,p in pages.items():
        if p.json_errors and path not in approved:finding('SCHEMA_PARSE',path,'; '.join(p.json_errors))
        editorial=path in guides and path in approved and path not in campaign
        for link in p.links:
            href=link['href'];t=urlsplit(urljoin(ORIGIN+path,href))
            if t.netloc.lower()not in('represent.au','www.represent.au')or t.scheme not in('http','https'):continue
            target=clean_path(t.path)
            if target==path and not t.fragment:continue
            if any(target=='/'+v or target.startswith('/'+v+'/')for v in PRIVATE):continue
            if t.path in redirects:
                redirect_links.append((path,href,redirects[t.path]));finding('LINK_REDIRECT',path,href+' -> '+redirects[t.path],'WARNING');continue
            if target not in pages:
                if (root/unquote(t.path).lstrip('/')).exists():continue
                broken.append((path,href));finding('LINK_BROKEN',path,href);continue
            if target!=path:incoming[target].add(path);graph[path].add(target)
            if t.fragment and unquote(t.fragment)not in pages[target].ids:
                # Text fragments do not reference an HTML id.
                if not t.fragment.startswith(':~:text='):fragments.append((path,href));finding('FRAGMENT_BROKEN',path,href)
            if editorial and target in campaign and target!=path:
                campaign_links.append((path,href));finding('EDITORIAL_CAMPAIGN',path,href)
            elif editorial and pages[target].noindex and target!=path:
                noindex_links.append((path,href));finding('EDITORIAL_NOINDEX',path,href)
        for a,b in zip(p.links,p.links[1:]):
            if clean_path(urlsplit(urljoin(ORIGIN+path,a['href'])).path)==clean_path(urlsplit(urljoin(ORIGIN+path,b['href'])).path)and a['href'].startswith('/')and a['href']!= '/':
                finding('LINK_ADJACENT_REVIEW',path,a['href']+' / '+b['href'],'INFORMATION')
    reached=set();q=deque(['/'])
    while q:
        path=q.popleft()
        if path in reached:continue
        reached.add(path);q.extend(graph[path]-reached)
    js_candidates=sorted(p for p in approved-reached if any(p in raw for x in pages.values()for attrs,raw in re.findall(r'<script\b([^>]*)>(.*?)</script>',x.source,re.S)if 'application/ld+json'not in attrs))
    orphans=sorted(approved-reached);zero=sorted(p for p in approved if p!='/'and not incoming[p])
    for path in orphans:finding('ORPHAN',path,'Unreachable from homepage HTML links')
    for bot in BOTS:
        rr=rules_for(groups,bot)
        if bot in SEARCH or bot=='Google-Extended':
            for path in ['/unknown-publication-check','/unknown-publication-check?x=1',*[f'/{v}{suffix}'for v in PRIVATE for suffix in('','/test','?x=1')]]:
                if allowed(rr,path):finding('RESTRICTED_ALLOWED',bot,path)
        if bot in('GPTBot','ClaudeBot'):
            for path in paths+['/unknown-publication-check']:
                if allowed(rr,quote(path,safe='/')):finding('TRAINING_ALLOWED',bot,path)
    # Existing Google-Extended permissions are individually approved. Never auto-enrol.
    extended=sorted(v for k,v in rules_for(groups,'Google-Extended')if k=='allow')
    if 'google_extended_allows'in baseline and extended!=baseline['google_extended_allows']:finding('GOOGLE_EXTENDED_CHANGED','/robots.txt','Individually approved allow inventory changed; separate approval required')
    metrics.update(sitemap_urls=len(urls),unique_sitemap_urls=len(counts),source_html_pages=len(pages),self_canonical=sum(pages[p].canonicals==[ORIGIN+quote(p,safe='/')]for p in paths if p in pages),indexable=sum(not pages[p].noindex for p in paths if p in pages),unique_titles=len(titles),single_h1=sum(len(pages[p].h1)==1 for p in paths if p in pages),llms_covered=sum(bool(listed[ORIGIN+quote(p,safe='/')])for p in paths),ai_search_covered=sum(all(allowed(rules_for(groups,b),quote(p,safe='/'))for b in SEARCH)for p in paths),google_extended_covered=sum(allowed(rules_for(groups,'Google-Extended'),quote(p,safe='/'))for p in paths),schema_pages=sum(bool(pages[p].nodes)for p in paths if p in pages),schema_errors=sum(bool(p.json_errors)for p in pages.values()),duplicate_schema_nodes=sum(len([n for n in p.nodes if isinstance(n,dict)and n.get('@id')])-len({json.dumps(n,sort_keys=True)for n in p.nodes if isinstance(n,dict)and n.get('@id')})for p in pages.values()),calculator_schema_coverage=sum({'WebPage','WebApplication','BreadcrumbList'}<={n.get('@type')for n in pages['/'+p].nodes if isinstance(n.get('@type'),str)}for p in CALCULATORS if '/'+p in pages),calculator_targets=sum('/'+p in pages for p in CALCULATORS),all_calculators=len(calculator_pages),reachable_sitemap=len(approved&reached),orphans=orphans,zero_incoming=zero,javascript_only_candidates=js_candidates,broken_links=len(broken),broken_fragments=len(fragments),editorial_campaign_links=len(campaign_links),redirect_links=len(redirect_links),editorial_noindex_links=len(noindex_links))
    if host:metrics['http_200']=sum(live.get(urlsplit(u).path,{}).get('status')==200 for u in urls)
    dedup={json.dumps(x,sort_keys=True):x for x in issues};issues=list(dedup.values());active={x['code']+' '+x['path']+' | '+x['message'].split(' Legacy review:')[0] for x in issues}
    # Stale exceptions are reviewable, not invisible permanent exemptions.
    for key in exceptions.keys()-active:issues.append({'level':'INFORMATION','code':'EXCEPTION_RESOLVED','path':key,'message':'Remove obsolete legacy exception'})
    return {'metrics':metrics,'issues':issues,'counts':dict(Counter(x['level']for x in issues)),'incoming':{p:sorted(incoming[p])for p in paths},'google_extended_allows':extended,'responses':{k:{kk:vv for kk,vv in v.items()if kk!='body'}for k,v in live.items()}}


def main():
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);cli.add_argument('--host');cli.add_argument('--json',type=Path);cli.add_argument('--audit',action='store_true');a=cli.parse_args();r=check(a.root,a.host)
    if a.json:a.json.write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps({'metrics':r['metrics'],'counts':r['counts']},ensure_ascii=False))
    for x in r['issues']:
        if x['level']!='INFORMATION':print(f"{x['level']} {x['code']} {x['path']}: {x['message']}")
    return 1 if not a.audit and r['counts'].get('ERROR')else 0


if __name__=='__main__':sys.exit(main())
