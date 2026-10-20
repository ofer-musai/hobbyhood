using System.ComponentModel.DataAnnotations;
using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.InfrastructureServices;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BaseWebApp.Server.Controllers;

[ApiController, Route("api/community/groups"), Authorize]
public class GroupsController(GroupService groups, GroupMeetupService meetups, GroupChatService chat) : ControllerBase
{
    private int UserId => User.GetUserId();

    [HttpGet]
    public async Task<IActionResult> Search([FromQuery] GroupPageQuery pagination, [FromQuery, MaxLength(200)] string? search, [FromQuery, MaxLength(40)] string? hobby, [FromQuery, Range(1d, 100d)] double radius = 25, [FromQuery] string sort = "recommended", CancellationToken cancellationToken = default) =>
        Page(await groups.SearchAsync(UserId, search, hobby, radius, sort, pagination, cancellationToken));

    [HttpGet("mine")]
    public async Task<IActionResult> Mine([FromQuery] GroupPageQuery pagination, CancellationToken cancellationToken) => Page(await groups.MineAsync(UserId, pagination, cancellationToken));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id, [FromQuery] GroupPageQuery pagination, CancellationToken cancellationToken)
    {
        var result = await groups.GetAsync(UserId, id, pagination, cancellationToken);
        Response.Headers["X-Has-More"] = result.HasMore ? "true" : "false";
        return Ok(result.Items.Single());
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateGroupRequest request, CancellationToken cancellationToken) => Ok(await groups.CreateAsync(UserId, request, cancellationToken));

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, GroupRequest request, CancellationToken cancellationToken) => Ok(await groups.UpdateAsync(UserId, id, request, cancellationToken));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken) { await groups.DeleteAsync(UserId, id, cancellationToken); return NoContent(); }

    [HttpPost("{id:int}/join")]
    public async Task<IActionResult> Join(int id, CancellationToken cancellationToken) => Ok(await groups.JoinAsync(UserId, id, cancellationToken));

    [HttpDelete("{id:int}/members/{memberId:int}")]
    public async Task<IActionResult> RemoveMember(int id, int memberId, CancellationToken cancellationToken) { await groups.RemoveMemberAsync(UserId, id, memberId, cancellationToken); return NoContent(); }

    [HttpPost("{id:int}/members/{memberId:int}/respond")]
    public async Task<IActionResult> DecideMembership(int id, int memberId, MembershipDecision request, CancellationToken cancellationToken) => Ok(await groups.DecideMembershipAsync(UserId, id, memberId, request, cancellationToken));

    [HttpGet("{id:int}/meetups")]
    public async Task<IActionResult> Meetups(int id, [FromQuery] GroupPageQuery pagination, CancellationToken cancellationToken) => Page(await meetups.GetAsync(UserId, id, pagination, cancellationToken));

    [HttpPost("{id:int}/meetups")]
    public async Task<IActionResult> ProposeTime(int id, TimeProposalRequest request, CancellationToken cancellationToken) => Ok(await meetups.ProposeAsync(UserId, id, request, cancellationToken));

    [HttpPost("{id:int}/meetups/{meetupId:int}/respond")]
    public async Task<IActionResult> DecideTime(int id, int meetupId, GroupMeetupDecision request, CancellationToken cancellationToken) => Ok(await meetups.DecideAsync(UserId, id, meetupId, request, cancellationToken));

    [HttpPut("{id:int}/meetups/{meetupId:int}/rsvp")]
    public async Task<IActionResult> Rsvp(int id, int meetupId, RsvpRequest request, CancellationToken cancellationToken) => Ok(await meetups.RsvpAsync(UserId, id, meetupId, request, cancellationToken));

    [HttpGet("{id:int}/messages")]
    public async Task<IActionResult> Messages(int id, [FromQuery, Range(0, int.MaxValue)] int afterId = 0, [FromQuery, Range(0, int.MaxValue)] int beforeId = 0, CancellationToken cancellationToken = default) => Ok(await chat.GetAsync(UserId, id, afterId, beforeId, cancellationToken));

    [EnableRateLimiting("chat"), HttpPost("{id:int}/messages")]
    public async Task<IActionResult> SendMessage(int id, MessageRequest request, CancellationToken cancellationToken) => Ok(await chat.SendAsync(UserId, id, request, cancellationToken));

    [HttpDelete("{id:int}/messages/{messageId:int}")]
    public async Task<IActionResult> DeleteMessage(int id, int messageId, CancellationToken cancellationToken) { await chat.DeleteAsync(UserId, id, messageId, cancellationToken); return NoContent(); }

    private IActionResult Page<T>(BoundedPage<T> result)
    {
        Response.Headers["X-Has-More"] = result.HasMore ? "true" : "false";
        return Ok(result.Items);
    }
}